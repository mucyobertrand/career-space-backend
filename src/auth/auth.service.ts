import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { hash as argon2Hash, verify as argon2Verify } from '@node-rs/argon2';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { SocialProvider } from '../common/enums';
import {
  RefreshToken,
  SocialAccount,
  User,
} from '../database/entities/user.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { SocialLoginDto } from './dto/social-login.dto';
import {
  SocialVerifierService,
  VerifiedIdentity,
} from './social-verifier.service';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/**
 * Session lifetimes, overridable via .env.
 *
 * Defaults are tuned for a mobile app people keep signed in for weeks, not a
 * banking console. The trade is explicit: a longer access token means a stolen
 * one stays usable longer, and a sign-out or ban takes until expiry to shut
 * every in-flight request out. One hour is a common mobile default and keeps
 * that window short enough to be reasonable.
 */
const DEFAULT_ACCESS_TTL_SECONDS = 60 * 60; // 1 hour (was 15 minutes)
const DEFAULT_REFRESH_TTL_DAYS = 90; // ~3 months (was 30 days)

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
    @InjectRepository(SocialAccount)
    private readonly socialAccounts: Repository<SocialAccount>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly verifier: SocialVerifierService,
    private readonly dataSource: DataSource,
  ) {}

  /** Access-token lifetime in seconds. */
  private get accessTtlSeconds(): number {
    const raw = Number(this.config.get<string>('JWT_ACCESS_TTL_SECONDS'));
    return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_ACCESS_TTL_SECONDS;
  }

  /** Refresh-token lifetime in days. How long "stay signed in" actually lasts. */
  private get refreshTtlDays(): number {
    const raw = Number(this.config.get<string>('JWT_REFRESH_TTL_DAYS'));
    return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_REFRESH_TTL_DAYS;
  }

  async register(dto: RegisterDto): Promise<TokenPair & { user: User }> {
    const email = dto.email.trim().toLowerCase();

    if (await this.users.findOne({ where: { email } })) {
      throw new ConflictException({
        error: {
          code: 'email_taken',
          message: 'That email is already registered.',
        },
      });
    }
    if (await this.users.findOne({ where: { username: dto.username } })) {
      throw new ConflictException({
        error: { code: 'username_taken', message: 'That username is taken.' },
      });
    }

    const user = await this.users.save(
      this.users.create({
        email,
        username: dto.username,
        passwordHash: await argon2Hash(dto.password),
        name: dto.username,
        firstName: dto.username,
      }),
    );

    return { ...(await this.issueTokens(user.id)), user };
  }

  async login(dto: LoginDto): Promise<TokenPair & { user: User }> {
    const email = dto.email.trim().toLowerCase();

    // passwordHash has select:false, so ask for it explicitly.
    const user = await this.users.findOne({
      where: { email },
      select: { id: true, email: true, passwordHash: true, deletedAt: true },
    });

    // Same error for unknown email and wrong password — revealing which one
    // turns this into an account-enumeration oracle.
    const invalid = () =>
      new UnauthorizedException({
        error: {
          code: 'invalid_credentials',
          message: 'That email or password is incorrect.',
        },
      });

    if (!user || user.deletedAt || !user.passwordHash) throw invalid();

    const ok = await argon2Verify(user.passwordHash, dto.password).catch(
      () => false,
    );
    if (!ok) throw invalid();

    const full = await this.users.findOneOrFail({ where: { id: user.id } });
    return { ...(await this.issueTokens(full.id)), user: full };
  }

  /**
   * POST /auth/social — Google and Apple.
   *
   * The client performs the OAuth dance natively and sends the resulting **ID
   * token**; the server verifies it and issues its own session. The provider's
   * token is never stored and never used again after this call.
   */
  async social(dto: SocialLoginDto): Promise<TokenPair & { user: User }> {
    const identity = await this.verifier.verify(
      dto.provider,
      dto.idToken,
      dto.nonce,
    );
    const user = await this.linkOrCreate(identity, dto.name ?? null);
    return { ...(await this.issueTokens(user.id)), user };
  }

  /**
   * Resolves a verified identity to a local account, in three steps:
   *
   *  1. Known (provider, sub) → that account. The only fully reliable match.
   *  2. Verified email matching an existing account → link the provider to it,
   *     so signing in with Google after registering with a password does not
   *     create a second account. Only when the provider says the email is
   *     verified: an unverified email would let anyone claim someone's account.
   *  3. Otherwise create a new account.
   */
  private async linkOrCreate(
    identity: VerifiedIdentity,
    nameFromClient: string | null,
  ): Promise<User> {
    const existingLink = await this.socialAccounts.findOne({
      where: {
        provider: identity.provider,
        providerUserId: identity.providerUserId,
      },
    });
    if (existingLink) {
      return this.users.findOneOrFail({ where: { id: existingLink.userId } });
    }

    const email = identity.email?.trim().toLowerCase() ?? null;

    return this.dataSource.transaction(async (manager) => {
      let user: User | null = null;

      if (email && identity.emailVerified) {
        user = await manager.findOne(User, { where: { email } });
      }

      if (!user) {
        // Apple only ever sends the name on the FIRST authorisation, and beside
        // the token rather than inside it — so prefer what the client passed.
        const displayName =
          nameFromClient ?? identity.name ?? email?.split('@')[0] ?? 'New user';

        user = await manager.save(
          manager.create(User, {
            email:
              email ?? `${identity.providerUserId}@${identity.provider}.local`,
            username: await this.uniqueUsername(manager, email, identity),
            passwordHash: null, // social-only account
            emailVerifiedAt: identity.emailVerified ? new Date() : null,
            name: displayName,
            firstName: displayName.split(' ')[0],
            avatarUrl: identity.avatarUrl,
          }),
        );
      }

      await manager.save(
        manager.create(SocialAccount, {
          userId: user.id,
          provider: identity.provider,
          providerUserId: identity.providerUserId,
          providerEmail: email,
        }),
      );

      return user;
    });
  }

  /** POST /auth/refresh — rotating, with reuse detection. */
  async refresh(rawToken: string): Promise<TokenPair> {
    const tokenHash = sha256(rawToken);
    const row = await this.refreshTokens.findOne({ where: { tokenHash } });

    if (!row) throw this.invalidRefresh();

    // A token presented twice means it leaked: the legitimate client already
    // rotated it. Kill the entire family rather than just this token.
    if (row.usedAt || row.revokedAt) {
      // Revoke the whole family unconditionally. Filtering on
      // `revokedAt: undefined` here was a bug: TypeORM rejects undefined in a
      // where clause outright, so this threw a 500 and the family survived —
      // the stolen token kept working, which is the exact opposite of what
      // reuse detection is for.
      await this.refreshTokens.update(
        { familyId: row.familyId },
        { revokedAt: new Date() },
      );
      throw new UnauthorizedException({
        error: {
          code: 'token_reuse_detected',
          message: 'Your session was ended for security. Sign in again.',
        },
      });
    }

    if (row.expiresAt.getTime() < Date.now()) throw this.invalidRefresh();

    row.usedAt = new Date();
    await this.refreshTokens.save(row);

    return this.issueTokens(row.userId, row.familyId);
  }

  async logout(rawToken: string): Promise<void> {
    const row = await this.refreshTokens.findOne({
      where: { tokenHash: sha256(rawToken) },
    });
    if (!row) return; // already gone — logout is idempotent
    await this.refreshTokens.update(
      { familyId: row.familyId },
      { revokedAt: new Date() },
    );
  }

  private async issueTokens(
    userId: string,
    familyId?: string,
  ): Promise<TokenPair> {
    // Read once so the signed `exp` and the returned `expiresIn` can never
    // disagree, even if config were reloaded mid-call.
    const accessTtl = this.accessTtlSeconds;

    const accessToken = await this.jwt.signAsync(
      { sub: userId },
      {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: accessTtl,
      },
    );

    // Opaque random string, not a JWT: it is only ever looked up by hash, and
    // a JWT would leak claims to anyone who read the device's storage.
    const refreshToken = randomBytes(48).toString('base64url');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.refreshTtlDays);

    await this.refreshTokens.save(
      this.refreshTokens.create({
        userId,
        tokenHash: sha256(refreshToken),
        familyId: familyId ?? randomUUID(),
        expiresAt,
      }),
    );

    return { accessToken, refreshToken, expiresIn: accessTtl };
  }

  private invalidRefresh() {
    return new UnauthorizedException({
      error: {
        code: 'invalid_token',
        message: 'Your session has expired. Sign in again.',
      },
    });
  }

  private async uniqueUsername(
    manager: EntityManager,
    email: string | null,
    identity: VerifiedIdentity,
  ): Promise<string> {
    const base =
      (email?.split('@')[0] ?? identity.provider).replace(/[^a-z0-9_]/gi, '') ||
      'user';
    for (let i = 0; i < 20; i++) {
      const candidate = i === 0 ? base : `${base}${i}`;
      const clash = await manager.findOne(User, {
        where: { username: candidate },
      });
      if (!clash) return candidate;
    }
    return `${base}_${randomBytes(4).toString('hex')}`;
  }
}

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

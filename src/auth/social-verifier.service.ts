import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { SocialProvider } from '../common/enums';

/** What both providers ultimately give us, once verified. */
export interface VerifiedIdentity {
  provider: SocialProvider;
  /** The provider's stable `sub` claim — the only durable identifier. */
  providerUserId: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  avatarUrl: string | null;
}

/**
 * Verifies Google and Apple ID tokens.
 *
 * THE RULE THAT MATTERS: the client sends an **ID token**, and the server
 * verifies it against the provider's public keys. Never trust a user id or
 * email posted directly by the client, and never accept a provider's *access*
 * token as proof of identity — an access token is a bearer credential for an
 * API, not an assertion about who the user is, and it can be minted for a
 * different app entirely. Checking `aud` is what stops a token issued to
 * someone else's app being replayed against yours.
 */
@Injectable()
export class SocialVerifierService {
  private readonly googleClientIds: string[];
  private readonly appleClientIds: string[];
  private readonly google: OAuth2Client;

  /** Apple publishes its signing keys here; jose caches and re-fetches on rotation. */
  private readonly appleJwks = createRemoteJWKSet(
    new URL('https://appleid.apple.com/auth/keys'),
  );

  constructor(private readonly config: ConfigService) {
    // Comma-separated: a mobile app typically has separate iOS, Android and Web
    // client ids, and any of them may be the `aud` of a valid token.
    this.googleClientIds = splitIds(
      this.config.get<string>('GOOGLE_CLIENT_IDS'),
    );
    this.appleClientIds = splitIds(this.config.get<string>('APPLE_CLIENT_IDS'));
    this.google = new OAuth2Client();
  }

  async verify(
    provider: SocialProvider,
    idToken: string,
    nonce?: string,
  ): Promise<VerifiedIdentity> {
    return provider === SocialProvider.Google
      ? this.verifyGoogle(idToken)
      : this.verifyApple(idToken, nonce);
  }

  /**
   * Google: `verifyIdToken` checks signature, issuer, expiry and audience in
   * one call. Passing every configured client id as `audience` is what makes a
   * token minted for another project fail.
   */
  private async verifyGoogle(idToken: string): Promise<VerifiedIdentity> {
    if (!this.googleClientIds.length) {
      throw new UnauthorizedException({
        error: {
          code: 'provider_not_configured',
          message: 'Google sign-in is not configured on this server.',
        },
      });
    }

    try {
      const ticket = await this.google.verifyIdToken({
        idToken,
        audience: this.googleClientIds,
      });
      const payload = ticket.getPayload();
      if (!payload?.sub) throw new Error('missing sub');

      return {
        provider: SocialProvider.Google,
        providerUserId: payload.sub,
        email: payload.email ?? null,
        emailVerified: payload.email_verified === true,
        name: payload.name ?? null,
        avatarUrl: payload.picture ?? null,
      };
    } catch {
      throw invalidToken();
    }
  }

  /**
   * Apple: no SDK, so verify the JWT directly against Apple's JWKS.
   *
   * Two Apple-specific traps:
   *
   * 1. Apple returns the user's name ONLY on the very first authorisation, and
   *    never again — and it arrives beside the token, not inside it. The client
   *    must send it on first sign-in or the name is lost permanently.
   * 2. `email` may be a private relay address (`@privaterelay.appleid.com`)
   *    when the user chose Hide My Email. It is a real, deliverable address,
   *    but it is per-app and the user can disable forwarding at any time — so
   *    never treat it as a stable identifier. That is why we key on `sub`.
   */
  private async verifyApple(
    idToken: string,
    expectedNonce?: string,
  ): Promise<VerifiedIdentity> {
    if (!this.appleClientIds.length) {
      throw new UnauthorizedException({
        error: {
          code: 'provider_not_configured',
          message: 'Apple sign-in is not configured on this server.',
        },
      });
    }

    try {
      const { payload } = await jwtVerify(idToken, this.appleJwks, {
        issuer: 'https://appleid.apple.com',
        audience: this.appleClientIds,
      });

      if (!payload.sub) throw new Error('missing sub');

      // Apple hashes the nonce it echoes back. The client sends the raw value;
      // compare against the SHA-256 hex, which is what Apple puts in the token.
      if (expectedNonce) {
        const claim = payload.nonce;
        if (
          typeof claim !== 'string' ||
          claim !== (await sha256Hex(expectedNonce))
        ) {
          throw new Error('nonce mismatch');
        }
      }

      const email = typeof payload.email === 'string' ? payload.email : null;
      return {
        provider: SocialProvider.Apple,
        providerUserId: payload.sub,
        email,
        // Apple sends this as the string "true" rather than a boolean.
        emailVerified:
          payload.email_verified === true || payload.email_verified === 'true',
        name: null, // never present in the token — see the note above
        avatarUrl: null, // Apple provides no avatar
      };
    } catch {
      throw invalidToken();
    }
  }
}

function splitIds(raw?: string): string[] {
  return (raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

async function sha256Hex(value: string): Promise<string> {
  const { createHash } = await import('crypto');
  return createHash('sha256').update(value).digest('hex');
}

function invalidToken() {
  return new UnauthorizedException({
    error: {
      code: 'invalid_provider_token',
      message: 'That sign-in could not be verified. Try again.',
    },
  });
}

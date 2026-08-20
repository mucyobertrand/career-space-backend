import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC } from './public.decorator';

declare module 'express' {
  interface Request {
    /** Local User.id, set once the access token is verified. */
    userId?: string;
  }
}

/**
 * Verifies our own access token on every request.
 *
 * Registered globally, so a route is protected unless marked @Public() —
 * forgetting a guard closes a route rather than opening one.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const header = request.headers.authorization;

    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        error: { code: 'unauthenticated', message: 'Sign in to continue.' },
      });
    }

    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(
        header.slice('Bearer '.length).trim(),
        { secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET') },
      );
      request.userId = payload.sub;
      return true;
    } catch {
      // 401 with this code is the client's signal to try /auth/refresh once.
      throw new UnauthorizedException({
        error: {
          code: 'invalid_token',
          message: 'Your session has expired. Sign in again.',
        },
      });
    }
  }
}

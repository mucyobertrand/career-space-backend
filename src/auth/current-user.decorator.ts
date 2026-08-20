import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/**
 * Injects the authenticated local User.id:
 *
 *     findAll(@CurrentUser() userId: string) { ... }
 *
 * Non-null by the time a handler runs — JwtAuthGuard rejects the request
 * otherwise — so handlers never need to null-check it.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string =>
    ctx.switchToHttp().getRequest<Request>().userId as string,
);

import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';

/**
 * Marks a route as reachable without an access token.
 *
 * JwtAuthGuard is registered globally, so everything is authenticated by
 * default and opening a route is an explicit, greppable decision.
 */
export const Public = () => SetMetadata(IS_PUBLIC, true);

import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../common/enums';

export const ROLES_KEY = 'roles';

/**
 * Restricts a route to the given roles:
 *
 *     @Roles(UserRole.Admin)
 *     @Post('catalog')
 *
 * Enforced by RolesGuard, which runs after JwtAuthGuard.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

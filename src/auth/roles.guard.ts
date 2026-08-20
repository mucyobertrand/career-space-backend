import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import { Repository } from 'typeorm';
import { UserRole } from '../common/enums';
import { User } from '../database/entities/user.entity';
import { ROLES_KEY } from './roles.decorator';

/**
 * Enforces @Roles(...). Registered globally but inert on routes without the
 * decorator, so ordinary endpoints pay nothing.
 *
 * The role is read from the DATABASE, not from a JWT claim. A claim would be
 * faster but goes stale: revoking someone's admin rights would not take effect
 * until their 15-minute access token expired. Admin routes are rare enough
 * that one extra query is the right trade for revocation being immediate.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const userId = request.userId;
    if (!userId) throw this.denied();

    const user = await this.users.findOne({
      where: { id: userId },
      select: { id: true, role: true, deletedAt: true },
    });

    if (!user || user.deletedAt || !required.includes(user.role)) {
      throw this.denied();
    }
    return true;
  }

  /**
   * 403, not 404. Hiding the route's existence would be security by obscurity
   * and would make a legitimate admin's misconfiguration impossible to debug.
   */
  private denied() {
    return new ForbiddenException({
      error: {
        code: 'forbidden',
        message: 'You do not have permission to do that.',
      },
    });
  }
}

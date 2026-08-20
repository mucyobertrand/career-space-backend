import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cv, User } from '../database/entities/user.entity';
import { UpdateMeDto } from './dto/update-me.dto';

/**
 * Profile reads and writes.
 *
 * There is no identity bridge here any more: the access token's `sub` IS the
 * local User.id, so JwtAuthGuard hands controllers a usable id directly.
 */
@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Cv) private readonly cvs: Repository<Cv>,
  ) {}

  async findWithCv(userId: string): Promise<{ user: User; cv: Cv | null }> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user || user.deletedAt)
      throw new NotFoundException('Profile not found.');
    const cv = await this.cvs.findOne({ where: { userId } });
    return { user, cv };
  }

  async update(userId: string, dto: UpdateMeDto): Promise<User> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('Profile not found.');

    if (dto.name !== undefined) user.name = dto.name;
    if (dto.firstName !== undefined) user.firstName = dto.firstName;
    if (dto.title !== undefined) user.title = dto.title;
    if (dto.preferences?.pushEnabled !== undefined) {
      user.pushEnabled = dto.preferences.pushEnabled;
    }
    if (dto.preferences?.emailDigestEnabled !== undefined) {
      user.emailDigestEnabled = dto.preferences.emailDigestEnabled;
    }

    return this.users.save(user);
  }

  /**
   * Soft delete, returning immediately (202). Purging cascades to everything
   * the user owns, so it is done out of band.
   */
  async softDelete(userId: string): Promise<void> {
    await this.users.update(userId, { deletedAt: new Date() });
  }
}

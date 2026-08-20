import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { buildPage, decodeCursor } from '../common/cursor';
import { clampLimit } from '../common/dto/pagination.dto';
import { Notification } from '../database/entities/engagement.entity';
import { ListNotificationsDto } from './dto/list-notifications.dto';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notifications: Repository<Notification>,
  ) {}

  /**
   * GET /notifications
   *
   * `unreadCount` is in EVERY response — Home and Profile show a badge and must
   * not have to load the list to render it.
   */
  async list(dto: ListNotificationsDto, userId: string) {
    const limit = clampLimit(dto.limit);
    const cursor = decodeCursor(dto.cursor);

    const rows = await this.notifications.find({
      where: {
        userId,
        ...(dto.unread === true ? { read: false } : {}),
        ...(cursor?.at ? { createdAt: LessThan(new Date(cursor.at)) } : {}),
      },
      order: { createdAt: 'DESC', id: 'DESC' },
      take: limit + 1,
    });

    const page = buildPage(rows, limit, (r) => ({
      id: r.id,
      at: r.createdAt.toISOString(),
    }));

    const unreadCount = await this.notifications.count({
      where: { userId, read: false },
    });

    return {
      data: page.data.map(serializeNotification),
      unreadCount,
      page: page.page,
    };
  }

  async setRead(id: string, userId: string, read: boolean) {
    const row = await this.notifications.findOne({ where: { id, userId } });
    if (!row) throw new NotFoundException('Notification not found.');
    row.read = read;
    return serializeNotification(await this.notifications.save(row));
  }

  async markAllRead(userId: string) {
    await this.notifications.update({ userId, read: false }, { read: true });
  }

  async remove(id: string, userId: string) {
    // Scoped by userId so one user cannot delete another's notification.
    await this.notifications.delete({ id, userId });
  }

  async clear(userId: string) {
    await this.notifications.delete({ userId });
  }
}

export function serializeNotification(n: Notification) {
  return {
    id: n.id,
    // `body`, not `notifications` — the old field name was a fixture accident.
    body: n.body,
    type: n.type,
    read: n.read,
    createdAt: n.createdAt.toISOString(),
    ...(n.targetKind && n.targetId
      ? { target: { kind: n.targetKind, id: n.targetId } }
      : {}),
  };
}

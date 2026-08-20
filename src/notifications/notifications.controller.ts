import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { ListNotificationsDto } from './dto/list-notifications.dto';
import { UpdateNotificationDto } from './dto/update-notification.dto';
import { NotificationsService } from './notifications.service';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Notifications')
@ApiBearerAuth('access-token')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  async list(
    @Query() dto: ListNotificationsDto,
    @CurrentUser() userId: string,
  ) {
    return this.notifications.list(dto, userId);
  }

  /** Declared before ':id' routes so it is not captured as an id. */
  @Post('read-all')
  @HttpCode(204)
  async readAll(@CurrentUser() userId: string) {
    await this.notifications.markAllRead(userId);
  }

  @Delete()
  @HttpCode(204)
  async clear(@CurrentUser() userId: string) {
    await this.notifications.clear(userId);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateNotificationDto,
    @CurrentUser() userId: string,
  ) {
    return this.notifications.setRead(id, userId, dto.read);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() userId: string,
  ) {
    await this.notifications.remove(id, userId);
  }
}

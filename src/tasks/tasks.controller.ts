import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import { timezoneOf } from '../common/timezone';
import { ListTasksDto } from './dto/list-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Tasks')
@ApiBearerAuth('access-token')
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  async list(
    @Query() dto: ListTasksDto,
    @CurrentUser() userId: string,
    @Req() req: Request,
  ) {
    return this.tasks.list(dto, userId, timezoneOf(req));
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() userId: string,
    @Req() req: Request,
  ) {
    return this.tasks.findOne(id, userId, timezoneOf(req));
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTaskDto,
    @CurrentUser() userId: string,
    @Req() req: Request,
  ) {
    return this.tasks.setUnread(
      id,
      userId,
      dto.unread ?? false,
      timezoneOf(req),
    );
  }
}

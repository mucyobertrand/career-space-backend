import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/current-user.decorator';
import { ApplyJobDto } from './dto/apply-job.dto';
import { SearchJobsDto } from './dto/search-jobs.dto';
import { JobsService } from './jobs.service';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Jobs')
@ApiBearerAuth('access-token')
@Controller()
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get('jobs')
  async search(@Query() dto: SearchJobsDto, @CurrentUser() userId: string) {
    return this.jobs.search(dto, userId);
  }

  /** Must be declared before 'jobs/:id' so it is not swallowed by it. */
  @Get('applications')
  async applications(@CurrentUser() userId: string) {
    return this.jobs.listApplications(userId);
  }

  @Get('jobs/:id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() userId: string,
  ) {
    return this.jobs.findOne(id, userId);
  }

  /** 20 applications per day (INTEGRATION.md §6). */
  @Throttle({ apply: { limit: 20, ttl: 86_400_000 } })
  @Post('jobs/:id/apply')
  async apply(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApplyJobDto,
    @CurrentUser() userId: string,
  ) {
    return this.jobs.apply(id, userId, dto);
  }
}

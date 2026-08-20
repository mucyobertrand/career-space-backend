import { Controller, DefaultValuePipe, Get, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import { timezoneOf } from '../common/timezone';
import { AnalyticsRange, ProfileService } from './profile.service';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

/** Backs the three tabs on app/(tabs)/profile.tsx. */
@ApiTags('Profile')
@ApiBearerAuth('access-token')
@Controller('me')
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get('portfolio')
  async portfolio(@CurrentUser() userId: string) {
    return this.profile.listPortfolio(userId);
  }

  @Get('reviews')
  async reviews(@CurrentUser() userId: string) {
    return this.profile.listReviews(userId);
  }

  @Get('analytics')
  async analytics(
    @Query('range', new DefaultValuePipe('7d')) range: string,
    @CurrentUser() userId: string,
    @Req() req: Request,
  ) {
    // Unknown ranges fall back rather than 422 — this is a chart toggle, and a
    // stale client sending "14d" should still render something.
    const safe: AnalyticsRange = (['7d', '10d', '30d'] as const).includes(
      range as AnalyticsRange,
    )
      ? (range as AnalyticsRange)
      : '7d';
    return this.profile.analytics(userId, safe, timezoneOf(req));
  }
}

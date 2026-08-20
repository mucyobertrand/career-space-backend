import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { localDateKey } from '../common/enums';
import { mediaUrl } from '../common/media';
import {
  PortfolioProject,
  Review,
} from '../database/entities/engagement.entity';
import { CvView } from '../database/entities/user.entity';

/** Ranges the Statistics chart offers. */
export const ANALYTICS_RANGES = ['7d', '10d', '30d'] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

const DAYS_IN: Record<AnalyticsRange, number> = {
  '7d': 7,
  '10d': 10,
  '30d': 30,
};

@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(PortfolioProject)
    private readonly portfolio: Repository<PortfolioProject>,
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    @InjectRepository(CvView) private readonly cvViews: Repository<CvView>,
  ) {}

  async listPortfolio(userId: string) {
    const rows = await this.portfolio.find({
      where: { userId },
      order: { position: 'ASC' },
    });

    return {
      data: rows.map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        year: p.year,
        imageUrl: mediaUrl(p.imageUrl),
        accent: p.accent,
      })),
    };
  }

  /**
   * `summary` is computed over ALL reviews, not the returned page — averaging a
   * paginated subset would quietly report the wrong number.
   */
  async listReviews(userId: string) {
    const rows = await this.reviews.find({
      where: { subjectId: userId },
      order: { createdAt: 'DESC' },
    });

    const count = rows.length;
    const average =
      count === 0
        ? 0
        : Math.round(
            (rows.reduce((sum, r) => sum + r.rating, 0) / count) * 10,
          ) / 10;

    return {
      data: rows.map((r) => ({
        id: r.id,
        author: r.author,
        role: r.role,
        rating: r.rating,
        text: r.text,
        createdAt: r.createdAt.toISOString(),
      })),
      summary: { average, count },
    };
  }

  /**
   * GET /me/analytics — one point per local day, so the chart's x-axis lines up
   * with what the user considers "today".
   */
  async analytics(userId: string, range: AnalyticsRange, timeZone: string) {
    const days = DAYS_IN[range];

    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (days - 1));

    const rows = await this.cvViews.find({
      where: { userId, viewedAt: MoreThanOrEqual(since) },
      select: { id: true, viewedAt: true },
    });

    // Pre-seed every day so gaps render as zero rather than disappearing.
    const buckets = new Map<string, number>();
    for (let i = 0; i < days; i++) {
      const d = new Date(since);
      d.setUTCDate(d.getUTCDate() + i);
      buckets.set(localDateKey(d, timeZone), 0);
    }
    for (const row of rows) {
      const key = localDateKey(row.viewedAt, timeZone);
      if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }

    const series = [...buckets.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, views]) => ({ date, views }));

    const total = series.reduce((sum, p) => sum + p.views, 0);

    // Change vs the previous point, matching the chart's tooltip.
    const last = series[series.length - 1]?.views ?? 0;
    const prev = series[series.length - 2]?.views ?? 0;
    const changePercent =
      prev === 0 ? 0 : Math.round(((last - prev) / prev) * 100);

    return { range, series, totals: { views: total, changePercent } };
  }
}

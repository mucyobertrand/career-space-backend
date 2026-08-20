import { mediaUrl } from '../common/media';
import { Job } from '../database/entities/job.entity';

/**
 * Wire shape from INTEGRATION.md §10.6.
 *
 * `postedAt` is an ISO instant, never "2 days ago" — a relative string goes
 * stale inside a cached response and cannot be localised.
 *
 * The four presentation colours the old fixture carried (typeColor,
 * levelColor, ...) are deliberately absent: they are derivable from `level`,
 * and the client already has that mapping.
 */
export function serializeJob(job: Job, applied: boolean) {
  return {
    id: job.id,
    title: job.title,
    company: job.company
      ? {
          name: job.company.name,
          logoUrl: mediaUrl(job.company.logoUrl),
          logoIcon: job.company.logoIcon,
        }
      : null,
    location: job.location,
    description: job.description,
    type: job.type,
    level: job.level,
    salary: {
      min: job.salaryMin,
      max: job.salaryMax,
      currency: job.salaryCurrency,
      period: job.salaryPeriod,
    },
    postedAt: job.postedAt.toISOString(),
    accent: job.accent,
    applied,
  };
}

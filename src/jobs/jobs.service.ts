import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { buildPage, decodeCursor, Page } from '../common/cursor';
import { clampLimit } from '../common/dto/pagination.dto';
import { Application, Job } from '../database/entities/job.entity';
import { ApplyJobDto } from './dto/apply-job.dto';
import { SearchJobsDto } from './dto/search-jobs.dto';
import { serializeJob } from './job.serializer';

@Injectable()
export class JobsService {
  constructor(
    @InjectRepository(Job) private readonly jobs: Repository<Job>,
    @InjectRepository(Application)
    private readonly applications: Repository<Application>,
  ) {}

  /** GET /jobs — Jobs tab, with the type/level filter pills. */
  async search(dto: SearchJobsDto, userId: string): Promise<Page<unknown>> {
    const limit = clampLimit(dto.limit);
    const cursor = decodeCursor(dto.cursor);

    const qb = this.jobs
      .createQueryBuilder('job')
      .leftJoinAndSelect('job.company', 'company')
      .where('job.closedAt IS NULL');

    if (dto.q) {
      qb.andWhere(
        '(job.title ILIKE :q OR company.name ILIKE :q OR job.location ILIKE :q OR job.description ILIKE :q)',
        { q: `%${dto.q}%` },
      );
    }

    const types = toArray(dto.type);
    if (types.length) qb.andWhere('job.type IN (:...types)', { types });

    const levels = toArray(dto.level);
    if (levels.length) qb.andWhere('job.level IN (:...levels)', { levels });

    // Newest first, id as the tiebreak so the cursor is deterministic when
    // several jobs share a postedAt.
    if (cursor?.at) {
      qb.andWhere('(job.postedAt, job.id) < (:cursorAt, :cursorId)', {
        cursorAt: cursor.at,
        cursorId: cursor.id,
      });
    }

    const rows = await qb
      .orderBy('job.postedAt', 'DESC')
      .addOrderBy('job.id', 'DESC')
      .take(limit + 1)
      .getMany();

    const page = buildPage(rows, limit, (r) => ({
      id: r.id,
      at: r.postedAt.toISOString(),
    }));

    const appliedIds = await this.appliedJobIds(
      userId,
      page.data.map((j) => j.id),
    );

    return {
      data: page.data.map((j) => serializeJob(j, appliedIds.has(j.id))),
      page: page.page,
    };
  }

  async findOne(id: string, userId: string) {
    const job = await this.jobs.findOne({
      where: { id },
      relations: { company: true },
    });
    if (!job) throw new NotFoundException('We could not find that job.');

    const applied = await this.applications.findOne({
      where: { userId, jobId: id },
    });
    return serializeJob(job, !!applied);
  }

  /**
   * POST /jobs/:id/apply
   *
   * The unique index on (userId, jobId) is the real guard: two concurrent
   * retries race, one inserts, the other gets a constraint violation which we
   * surface as 409 rather than a 500.
   */
  async apply(jobId: string, userId: string, dto: ApplyJobDto) {
    const job = await this.jobs.findOne({ where: { id: jobId } });
    if (!job) throw new NotFoundException('We could not find that job.');

    const existing = await this.applications.findOne({
      where: { userId, jobId },
    });
    if (existing) {
      throw new ConflictException({
        error: {
          code: 'already_applied',
          message: 'You have already applied to this role.',
        },
      });
    }

    try {
      const saved = await this.applications.save(
        this.applications.create({
          userId,
          jobId,
          coverLetter: dto.coverLetter ?? null,
        }),
      );
      return {
        applicationId: saved.id,
        status: saved.status,
        submittedAt: saved.submittedAt.toISOString(),
      };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          error: {
            code: 'already_applied',
            message: 'You have already applied to this role.',
          },
        });
      }
      throw err;
    }
  }

  /** GET /applications — not yet consumed by the app, but specified. */
  async listApplications(userId: string) {
    const rows = await this.applications.find({
      where: { userId },
      relations: { job: { company: true } },
      order: { submittedAt: 'DESC' },
    });

    return {
      data: rows.map((a) => ({
        id: a.id,
        status: a.status,
        submittedAt: a.submittedAt.toISOString(),
        job: a.job ? serializeJob(a.job, true) : null,
      })),
    };
  }

  private async appliedJobIds(
    userId: string,
    jobIds: string[],
  ): Promise<Set<string>> {
    if (!jobIds.length) return new Set();
    const rows = await this.applications.find({
      where: { userId, jobId: In(jobIds) },
    });
    return new Set(rows.map((r) => r.jobId));
  }
}

function toArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

/** Postgres unique_violation. */
function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: string }).code === '23505'
  );
}

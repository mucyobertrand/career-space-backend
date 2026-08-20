import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { localDateKey } from '../common/enums';
import { Task } from '../database/entities/task.entity';
import { ListTasksDto } from './dto/list-tasks.dto';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
  ) {}

  /**
   * GET /tasks?from=&to=
   *
   * `from`/`to` are LOCAL calendar dates in the caller's timezone, so they are
   * converted to instants at the local day boundaries before querying. Doing
   * this in UTC would put a 22:00 task on the wrong day for anyone east of GMT
   * — the subtle bug this whole timezone dance exists to avoid.
   */
  async list(dto: ListTasksDto, userId: string, timeZone: string) {
    const from = startOfLocalDay(dto.from, timeZone);
    const to = endOfLocalDay(dto.to, timeZone);

    const rows = await this.tasks.find({
      where: { userId, startsAt: Between(from, to) },
      order: { startsAt: 'ASC' },
    });

    const filtered = dto.unread === true ? rows.filter((t) => t.unread) : rows;

    // MiniCalendar puts a dot under every day that has tasks. Computing this
    // over a wider window means the client does not need one request per
    // visible week just to know where the dots go.
    const dotFrom = addDays(from, -21);
    const dotTo = addDays(to, 21);
    const around = await this.tasks.find({
      where: { userId, startsAt: Between(dotFrom, dotTo) },
      select: { id: true, startsAt: true },
    });

    const datesWithTasks = [
      ...new Set(around.map((t) => localDateKey(t.startsAt, timeZone))),
    ].sort();

    return {
      data: filtered.map((t) => serializeTask(t, timeZone)),
      datesWithTasks,
    };
  }

  async findOne(id: string, userId: string, timeZone: string) {
    // Scoped by userId, not just id: checking ownership on the object is what
    // stops an IDOR here.
    const task = await this.tasks.findOne({ where: { id, userId } });
    if (!task) throw new NotFoundException('We could not find that task.');
    return serializeTask(task, timeZone);
  }

  async setUnread(
    id: string,
    userId: string,
    unread: boolean,
    timeZone: string,
  ) {
    const task = await this.tasks.findOne({ where: { id, userId } });
    if (!task) throw new NotFoundException('We could not find that task.');
    task.unread = unread;
    return serializeTask(await this.tasks.save(task), timeZone);
  }
}

export function serializeTask(task: Task, timeZone: string) {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    startsAt: task.startsAt.toISOString(),
    endsAt: task.endsAt.toISOString(),
    // Precomputed so the client never has to re-derive the local day.
    localDate: localDateKey(task.startsAt, timeZone),
    taskCount: task.taskCount,
    mode: task.mode,
    unread: task.unread,
    accent: task.accent,
    illustration: {
      primary: task.illustrationPrimary,
      secondary: task.illustrationSecondary,
    },
  };
}

/**
 * The instant at which a local calendar day begins in `timeZone`.
 *
 * Derived by measuring the zone's offset at that date rather than assuming a
 * fixed one, so it stays correct across DST transitions.
 */
function startOfLocalDay(date: string, timeZone: string): Date {
  return zonedTimeToInstant(`${date}T00:00:00`, timeZone);
}

function endOfLocalDay(date: string, timeZone: string): Date {
  return zonedTimeToInstant(`${date}T23:59:59.999`, timeZone);
}

function zonedTimeToInstant(localIso: string, timeZone: string): Date {
  // Interpret the wall-clock string as UTC first, then correct by the zone's
  // actual offset at that moment.
  const asUtc = new Date(`${localIso}Z`);
  const offsetMs = offsetOf(asUtc, timeZone);
  return new Date(asUtc.getTime() - offsetMs);
}

/** Milliseconds `timeZone` is ahead of UTC at the given instant. */
function offsetOf(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);

  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asIfUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour') % 24,
    get('minute'),
    get('second'),
  );
  return asIfUtc - instant.getTime();
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setUTCDate(out.getUTCDate() + n);
  return out;
}

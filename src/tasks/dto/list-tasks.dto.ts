import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, Matches } from 'class-validator';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** GET /tasks — inclusive local dates, resolved with X-Timezone. */
export class ListTasksDto {
  @Matches(ISO_DATE, { message: 'from must be a YYYY-MM-DD date' })
  from!: string;

  @Matches(ISO_DATE, { message: 'to must be a YYYY-MM-DD date' })
  to!: string;

  /** Backs the All / Unread pills on the calendar screen. */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  unread?: boolean;
}

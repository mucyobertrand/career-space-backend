import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

/** Shared query params for every paginated endpoint (INTEGRATION.md §7). */
export class PaginationQueryDto {
  /**
   * Page size. Clamped server-side rather than erroring, per the spec:
   * "do not error on over-max, just clamp".
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;

  @IsOptional()
  @IsString()
  cursor?: string;
}

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 50;

export const clampLimit = (limit?: number): number =>
  Math.min(Math.max(limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);

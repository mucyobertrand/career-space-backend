import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { JobLevel, JobType } from '../../common/enums';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/** GET /jobs. `type` and `level` are repeatable (INTEGRATION.md §7). */
export class SearchJobsDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;

  @IsOptional()
  @IsEnum(JobType, { each: true })
  type?: JobType | JobType[];

  @IsOptional()
  @IsEnum(JobLevel, { each: true })
  level?: JobLevel | JobLevel[];
}

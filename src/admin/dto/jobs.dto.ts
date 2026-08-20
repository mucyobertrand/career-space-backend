import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Accent, JobLevel, JobType, SalaryPeriod } from '../../common/enums';

export class CreateCompanyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  /** Absolute HTTPS URL. Leave null when using logoIcon instead. */
  @IsOptional()
  @IsUrl({ require_tld: false })
  logoUrl?: string;

  /**
   * Ionicons glyph, e.g. "logo-apple". Preferred where the icon set covers the
   * brand — no artwork to host, no trademark question. Wins over logoUrl.
   */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  logoIcon?: string;
}

export class UpdateCompanyDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(120) name?: string;
  @IsOptional() @IsUrl({ require_tld: false }) logoUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(60) logoIcon?: string | null;
}

export class CreateJobDto {
  @IsUUID()
  companyId!: string;

  @IsString() @MinLength(2) @MaxLength(200) title!: string;
  @IsString() @MinLength(2) @MaxLength(200) location!: string;
  @IsString() @MinLength(10) @MaxLength(4000) description!: string;

  @IsEnum(JobType) type!: JobType;
  @IsEnum(JobLevel) level!: JobLevel;

  @IsInt() @Min(0) salaryMin!: number;
  @IsInt() @Min(0) salaryMax!: number;
  @IsString() @Length(3, 3) salaryCurrency!: string;

  @IsOptional() @IsEnum(SalaryPeriod) salaryPeriod?: SalaryPeriod;
  @IsEnum(Accent) accent!: Accent;
}

export class UpdateJobDto {
  @IsOptional() @IsUUID() companyId?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(200) title?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(200) location?: string;
  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  description?: string;
  @IsOptional() @IsEnum(JobType) type?: JobType;
  @IsOptional() @IsEnum(JobLevel) level?: JobLevel;
  @IsOptional() @IsInt() @Min(0) salaryMin?: number;
  @IsOptional() @IsInt() @Min(0) salaryMax?: number;
  @IsOptional() @IsString() @Length(3, 3) salaryCurrency?: string;
  @IsOptional() @IsEnum(SalaryPeriod) salaryPeriod?: SalaryPeriod;
  @IsOptional() @IsEnum(Accent) accent?: Accent;
}

import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Accent, CatalogKind, Level } from '../../common/enums';

export class LessonInputDto {
  /** Omit to create; supply to update an existing lesson in place. */
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsInt()
  @Min(1)
  @Max(100_000)
  durationMinutes!: number;
}

export class CreateCatalogItemDto {
  @IsEnum(CatalogKind)
  kind!: CatalogKind;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @IsUrl({ require_tld: false })
  imageUrl!: string;

  /** MINOR UNITS (cents). 80000 is $800.00 — never send a float for money. */
  @IsInt()
  @Min(0)
  priceAmount!: number;

  @IsString()
  @Length(3, 3)
  priceCurrency!: string;

  @IsInt()
  @Min(1)
  durationMinutes!: number;

  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(5)
  rating!: number;

  @IsInt()
  @Min(0)
  studentCount!: number;

  /** Design token, not a hex colour — the client maps it via theme.ts. */
  @IsEnum(Accent)
  accent!: Accent;

  @IsEnum(Level)
  level!: Level;

  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  description!: string;

  @IsUUID()
  categoryId!: string;

  /** Must match PopularTag labels to appear under the Home filter chips. */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsBoolean()
  published?: boolean;

  @IsOptional()
  @IsInt()
  position?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LessonInputDto)
  lessons?: LessonInputDto[];
}

/** Every field optional — PATCH semantics. */
export class UpdateCatalogItemDto {
  @IsOptional() @IsEnum(CatalogKind) kind?: CatalogKind;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(200) title?: string;
  @IsOptional() @IsUrl({ require_tld: false }) imageUrl?: string;
  @IsOptional() @IsInt() @Min(0) priceAmount?: number;
  @IsOptional() @IsString() @Length(3, 3) priceCurrency?: string;
  @IsOptional() @IsInt() @Min(1) durationMinutes?: number;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(5)
  rating?: number;
  @IsOptional() @IsInt() @Min(0) studentCount?: number;
  @IsOptional() @IsEnum(Accent) accent?: Accent;
  @IsOptional() @IsEnum(Level) level?: Level;
  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  description?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
  @IsOptional() @IsBoolean() published?: boolean;
  @IsOptional() @IsInt() position?: number;

  /**
   * Replaces the whole lesson list. Lessons with an `id` are updated in place;
   * those without are created; any omitted are deleted — which also removes
   * their progress rows, so omit deliberately.
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LessonInputDto)
  lessons?: LessonInputDto[];
}

export class CategoryDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  title!: string;
}

export class PopularTagDto {
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  label!: string;

  @IsOptional()
  @IsInt()
  position?: number;
}

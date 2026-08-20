import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { CatalogKind, Level } from '../../common/enums';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * GET /catalog/search (INTEGRATION.md §10.2).
 *
 * `kind`, `level` and `tag` are repeatable: repeated values OR together,
 * different keys AND together — matching how the client composes filter pills.
 */
export class SearchCatalogDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;

  @IsOptional()
  @IsEnum(CatalogKind, { each: true })
  kind?: CatalogKind | CatalogKind[];

  @IsOptional()
  @IsEnum(Level, { each: true })
  level?: Level | Level[];

  @IsOptional()
  @IsString({ each: true })
  tag?: string | string[];
}

import { IsEnum, IsUUID } from 'class-validator';
import { FavoriteKind } from '../../common/enums';

/** POST /favorites — mirrors the client's `kind:id` namespacing. */
export class AddFavoriteDto {
  @IsEnum(FavoriteKind)
  kind!: FavoriteKind;

  @IsUUID()
  id!: string;
}

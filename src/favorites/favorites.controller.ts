import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { FavoriteKind } from '../common/enums';
import { AddFavoriteDto } from './dto/add-favorite.dto';
import { FavoritesService } from './favorites.service';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Favorites')
@ApiBearerAuth('access-token')
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  @Get()
  async list(@CurrentUser() userId: string) {
    return this.favorites.list(userId);
  }

  /** 200 rather than 201 when it was already a favorite — idempotent. */
  @Post()
  @HttpCode(200)
  async add(@Body() dto: AddFavoriteDto, @CurrentUser() userId: string) {
    return this.favorites.add(userId, dto.kind, dto.id);
  }

  @Delete(':kind/:id')
  @HttpCode(204)
  async remove(
    @Param('kind', new ParseEnumPipe(FavoriteKind)) kind: FavoriteKind,
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() userId: string,
  ) {
    await this.favorites.remove(userId, kind, id);
  }
}

import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/current-user.decorator';
import { CatalogService } from './catalog.service';
import { LessonProgressDto } from './dto/lesson-progress.dto';
import { SearchCatalogDto } from './dto/search-catalog.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Catalog')
@ApiBearerAuth('access-token')
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  /** GET /catalog/sections — Home. */
  @Get('catalog/sections')
  sections() {
    return this.catalog.sections();
  }

  /**
   * GET /catalog/search — Search tab.
   * Tighter bucket than plain reads: search is the expensive query.
   */
  @Throttle({ search: { limit: 30, ttl: 60_000 } })
  @Get('catalog/search')
  search(@Query() dto: SearchCatalogDto) {
    return this.catalog.search(dto);
  }

  /** GET /categories — Search tab category list. */
  @Get('categories')
  categories() {
    return this.catalog.listCategories();
  }

  /** GET /catalog/:id — Details screen. Must come after the static routes. */
  @Get('catalog/:id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() userId: string,
  ) {
    return this.catalog.findOne(id, userId);
  }

  /** PUT /catalog/:itemId/lessons/:lessonId/progress — tick a lesson off. */
  @Put('catalog/:itemId/lessons/:lessonId/progress')
  async setProgress(
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: LessonProgressDto,
    @CurrentUser() userId: string,
  ) {
    return this.catalog.setLessonProgress(itemId, lessonId, userId, dto.done);
  }
}

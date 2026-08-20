import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../common/enums';
import { AdminService } from './admin.service';
import {
  CategoryDto,
  CreateCatalogItemDto,
  PopularTagDto,
  UpdateCatalogItemDto,
} from './dto/catalog.dto';
import {
  CreateCompanyDto,
  CreateJobDto,
  UpdateCompanyDto,
  UpdateJobDto,
} from './dto/jobs.dto';

/**
 * Content management. Every route here is admin-only.
 *
 * @Roles sits on the CLASS, so a new endpoint added below is protected by
 * default — the failure mode of forgetting the decorator is a locked route
 * rather than an open one.
 */
@ApiTags('Admin')
@ApiBearerAuth('access-token')
@Roles(UserRole.Admin)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  /* ------------------------------------------------------------- catalog */

  /** Unlike GET /catalog/sections, this includes unpublished items. */
  @Get('catalog')
  listCatalog() {
    return this.admin.listCatalog();
  }

  @Post('catalog')
  createCatalogItem(@Body() dto: CreateCatalogItemDto) {
    return this.admin.createCatalogItem(dto);
  }

  @Patch('catalog/:id')
  updateCatalogItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCatalogItemDto,
  ) {
    return this.admin.updateCatalogItem(id, dto);
  }

  /** Preferred over DELETE — hides the item without destroying progress. */
  @Post('catalog/:id/unpublish')
  @HttpCode(200)
  unpublish(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.unpublishCatalogItem(id);
  }

  /** Destructive. Requires ?force=true; prefer unpublish. */
  @Delete('catalog/:id')
  @HttpCode(204)
  async deleteCatalogItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('force', new ParseBoolPipe({ optional: true })) force?: boolean,
  ) {
    await this.admin.deleteCatalogItem(id, force === true);
  }

  /* ---------------------------------------------------------- categories */

  @Post('categories')
  createCategory(@Body() dto: CategoryDto) {
    return this.admin.createCategory(dto);
  }

  @Patch('categories/:id')
  updateCategory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CategoryDto,
  ) {
    return this.admin.updateCategory(id, dto);
  }

  /** 409 while any item still references it, rather than orphaning them. */
  @Delete('categories/:id')
  @HttpCode(204)
  async deleteCategory(@Param('id', ParseUUIDPipe) id: string) {
    await this.admin.deleteCategory(id);
  }

  /* --------------------------------------------------------- popular tags */

  @Post('tags')
  upsertTag(@Body() dto: PopularTagDto) {
    return this.admin.upsertTag(dto);
  }

  @Delete('tags/:id')
  @HttpCode(204)
  async deleteTag(@Param('id', ParseUUIDPipe) id: string) {
    await this.admin.deleteTag(id);
  }

  /* ------------------------------------------------------------ companies */

  @Get('companies')
  listCompanies() {
    return this.admin.listCompanies();
  }

  @Post('companies')
  createCompany(@Body() dto: CreateCompanyDto) {
    return this.admin.createCompany(dto);
  }

  @Patch('companies/:id')
  updateCompany(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompanyDto,
  ) {
    return this.admin.updateCompany(id, dto);
  }

  /* ----------------------------------------------------------------- jobs */

  @Post('jobs')
  createJob(@Body() dto: CreateJobDto) {
    return this.admin.createJob(dto);
  }

  @Patch('jobs/:id')
  updateJob(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateJobDto) {
    return this.admin.updateJob(id, dto);
  }

  /** Closing keeps existing applications; deleting would cascade them away. */
  @Post('jobs/:id/close')
  @HttpCode(200)
  closeJob(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.closeJob(id);
  }

  @Post('jobs/:id/reopen')
  @HttpCode(200)
  reopenJob(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.reopenJob(id);
  }
}

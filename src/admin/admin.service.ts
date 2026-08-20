import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Not, Repository } from 'typeorm';
import { serializeCatalogItem } from '../catalog/catalog.serializer';
import {
  CatalogItem,
  Category,
  Lesson,
  PopularTag,
} from '../database/entities/catalog.entity';
import { Company, Job } from '../database/entities/job.entity';
import { serializeJob } from '../jobs/job.serializer';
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

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(CatalogItem)
    private readonly items: Repository<CatalogItem>,
    @InjectRepository(Lesson) private readonly lessons: Repository<Lesson>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(PopularTag) private readonly tags: Repository<PopularTag>,
    @InjectRepository(Job) private readonly jobs: Repository<Job>,
    @InjectRepository(Company) private readonly companies: Repository<Company>,
    private readonly dataSource: DataSource,
  ) {}

  /* ---------------------------------------------------------------- catalog */

  /** Admin listing includes unpublished items, unlike the public endpoint. */
  async listCatalog() {
    const rows = await this.items.find({
      relations: { category: true },
      order: { kind: 'ASC', position: 'ASC' },
    });
    return {
      data: rows.map((r) => ({
        ...serializeCatalogItem(r),
        published: r.published,
        position: r.position,
      })),
    };
  }

  async createCatalogItem(dto: CreateCatalogItemDto) {
    await this.assertCategoryExists(dto.categoryId);

    // The read-back happens AFTER the transaction commits. Reading through
    // `this.items` inside the transaction uses a different connection and
    // cannot see uncommitted rows — that returned a spurious 404.
    const id = await this.dataSource.transaction(async (manager) => {
      const item = await manager.save(
        manager.create(CatalogItem, {
          kind: dto.kind,
          title: dto.title,
          imageUrl: dto.imageUrl,
          priceAmount: dto.priceAmount,
          priceCurrency: dto.priceCurrency.toUpperCase(),
          durationMinutes: dto.durationMinutes,
          rating: dto.rating,
          studentCount: dto.studentCount,
          accent: dto.accent,
          level: dto.level,
          description: dto.description,
          tags: dto.tags ?? [],
          categoryId: dto.categoryId,
          published: dto.published ?? true,
          position: dto.position ?? 0,
        }),
      );

      if (dto.lessons?.length) {
        await manager.save(
          dto.lessons.map((l, i) =>
            manager.create(Lesson, {
              itemId: item.id,
              title: l.title,
              durationMinutes: l.durationMinutes,
              position: i,
            }),
          ),
        );
      }

      return item.id;
    });

    return this.findCatalogItemOrThrow(id);
  }

  async updateCatalogItem(id: string, dto: UpdateCatalogItemDto) {
    const item = await this.items.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Item not found.');
    if (dto.categoryId) await this.assertCategoryExists(dto.categoryId);

    await this.dataSource.transaction(async (manager) => {
      Object.assign(item, {
        ...(dto.kind !== undefined && { kind: dto.kind }),
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.imageUrl !== undefined && { imageUrl: dto.imageUrl }),
        ...(dto.priceAmount !== undefined && { priceAmount: dto.priceAmount }),
        ...(dto.priceCurrency !== undefined && {
          priceCurrency: dto.priceCurrency.toUpperCase(),
        }),
        ...(dto.durationMinutes !== undefined && {
          durationMinutes: dto.durationMinutes,
        }),
        ...(dto.rating !== undefined && { rating: dto.rating }),
        ...(dto.studentCount !== undefined && {
          studentCount: dto.studentCount,
        }),
        ...(dto.accent !== undefined && { accent: dto.accent }),
        ...(dto.level !== undefined && { level: dto.level }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.categoryId !== undefined && { categoryId: dto.categoryId }),
        ...(dto.tags !== undefined && { tags: dto.tags }),
        ...(dto.published !== undefined && { published: dto.published }),
        ...(dto.position !== undefined && { position: dto.position }),
      });
      await manager.save(item);

      if (dto.lessons) {
        await this.syncLessons(manager, id, dto.lessons);
      }
    });

    // Same reason as create: read only once the transaction has committed.
    return this.findCatalogItemOrThrow(id);
  }

  /**
   * Unpublish rather than delete.
   *
   * Deleting a catalog item cascades to its lessons and every user's progress
   * on them. Unpublishing hides it from the app while preserving that history,
   * which is almost always what "remove this course" actually means.
   */
  async unpublishCatalogItem(id: string) {
    const item = await this.items.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Item not found.');
    item.published = false;
    await this.items.save(item);
    return { id, published: false };
  }

  /**
   * Permanent delete. Requires ?force=true precisely because it destroys every
   * user's progress on this item — the destructive path should be explicit.
   */
  async deleteCatalogItem(id: string, force: boolean) {
    if (!force) {
      throw new BadRequestException({
        error: {
          code: 'confirmation_required',
          message:
            "Deleting removes all lessons and every user's progress. Unpublish instead, or repeat with ?force=true.",
        },
      });
    }
    const result = await this.items.delete({ id });
    if (!result.affected) throw new NotFoundException('Item not found.');
  }

  /**
   * Replaces the lesson list: update by id, create when absent, delete the rest.
   * Deletion cascades to lesson_progress, so omitting a lesson discards the
   * completion history for it.
   */
  private async syncLessons(
    manager: EntityManager,
    itemId: string,
    incoming: { id?: string; title: string; durationMinutes: number }[],
  ) {
    const keptIds = incoming
      .map((l) => l.id)
      .filter((id): id is string => !!id);

    await manager.delete(
      Lesson,
      keptIds.length ? { itemId, id: Not(In(keptIds)) } : { itemId },
    );

    if (!incoming.length) return;

    await manager.save(
      incoming.map((l, i) =>
        manager.create(Lesson, {
          ...(l.id ? { id: l.id } : {}),
          itemId,
          title: l.title,
          durationMinutes: l.durationMinutes,
          position: i,
        }),
      ),
    );
  }

  private async findCatalogItemOrThrow(id: string) {
    const item = await this.items.findOne({
      where: { id },
      relations: { category: true, lessons: true },
    });
    if (!item) throw new NotFoundException('Item not found.');
    return serializeCatalogItem(item, { includeLessons: true });
  }

  private async assertCategoryExists(categoryId: string) {
    const exists = await this.categories.findOne({ where: { id: categoryId } });
    if (!exists) throw new BadRequestException('That category does not exist.');
  }

  /* ------------------------------------------------------------- categories */

  async createCategory(dto: CategoryDto) {
    const slug = slugify(dto.title);
    if (
      await this.categories.findOne({ where: [{ title: dto.title }, { slug }] })
    ) {
      throw new ConflictException({
        error: {
          code: 'category_exists',
          message: 'That category already exists.',
        },
      });
    }
    const row = await this.categories.save(
      this.categories.create({ title: dto.title, slug }),
    );
    return { id: row.id, title: row.title, slug: row.slug };
  }

  async updateCategory(id: string, dto: CategoryDto) {
    const row = await this.categories.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Category not found.');
    row.title = dto.title;
    row.slug = slugify(dto.title);
    await this.categories.save(row);
    return { id: row.id, title: row.title, slug: row.slug };
  }

  /** Refuses while items still reference it, rather than orphaning them. */
  async deleteCategory(id: string) {
    const inUse = await this.items.count({ where: { categoryId: id } });
    if (inUse > 0) {
      throw new ConflictException({
        error: {
          code: 'category_in_use',
          message: `${inUse} item(s) still use this category. Move them first.`,
        },
      });
    }
    const result = await this.categories.delete({ id });
    if (!result.affected) throw new NotFoundException('Category not found.');
  }

  /* ------------------------------------------------------------ popular tags */

  async upsertTag(dto: PopularTagDto) {
    const existing = await this.tags.findOne({ where: { label: dto.label } });
    if (existing) {
      existing.position = dto.position ?? existing.position;
      await this.tags.save(existing);
      return existing;
    }
    return this.tags.save(
      this.tags.create({ label: dto.label, position: dto.position ?? 0 }),
    );
  }

  async deleteTag(id: string) {
    const result = await this.tags.delete({ id });
    if (!result.affected) throw new NotFoundException('Tag not found.');
  }

  /* ------------------------------------------------------------------- jobs */

  async createCompany(dto: CreateCompanyDto) {
    if (await this.companies.findOne({ where: { name: dto.name } })) {
      throw new ConflictException({
        error: {
          code: 'company_exists',
          message: 'That company already exists.',
        },
      });
    }
    return this.companies.save(
      this.companies.create({
        name: dto.name,
        logoUrl: dto.logoUrl ?? null,
        logoIcon: dto.logoIcon ?? null,
      }),
    );
  }

  async listCompanies() {
    return { data: await this.companies.find({ order: { name: 'ASC' } }) };
  }

  async updateCompany(id: string, dto: UpdateCompanyDto) {
    const row = await this.companies.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Company not found.');
    if (dto.name !== undefined) row.name = dto.name;
    if (dto.logoUrl !== undefined) row.logoUrl = dto.logoUrl;
    if (dto.logoIcon !== undefined) row.logoIcon = dto.logoIcon;
    return this.companies.save(row);
  }

  async createJob(dto: CreateJobDto) {
    const company = await this.companies.findOne({
      where: { id: dto.companyId },
    });
    if (!company) throw new BadRequestException('That company does not exist.');
    if (dto.salaryMin > dto.salaryMax) {
      throw new BadRequestException('salaryMin cannot exceed salaryMax.');
    }

    const job = await this.jobs.save(
      this.jobs.create({
        ...dto,
        salaryCurrency: dto.salaryCurrency.toUpperCase(),
        postedAt: new Date(),
      }),
    );
    return serializeJob({ ...job, company }, false);
  }

  async updateJob(id: string, dto: UpdateJobDto) {
    const job = await this.jobs.findOne({
      where: { id },
      relations: { company: true },
    });
    if (!job) throw new NotFoundException('Job not found.');
    if (dto.companyId) {
      const company = await this.companies.findOne({
        where: { id: dto.companyId },
      });
      if (!company)
        throw new BadRequestException('That company does not exist.');
      job.company = company;
    }
    Object.assign(job, dto);
    if (job.salaryMin > job.salaryMax) {
      throw new BadRequestException('salaryMin cannot exceed salaryMax.');
    }
    const saved = await this.jobs.save(job);
    return serializeJob(saved, false);
  }

  /**
   * Closing sets closedAt, which removes it from /jobs while keeping existing
   * applications intact. Deleting a job would cascade those away.
   */
  async closeJob(id: string) {
    const job = await this.jobs.findOne({ where: { id } });
    if (!job) throw new NotFoundException('Job not found.');
    job.closedAt = new Date();
    await this.jobs.save(job);
    return { id, closedAt: job.closedAt.toISOString() };
  }

  async reopenJob(id: string) {
    const job = await this.jobs.findOne({ where: { id } });
    if (!job) throw new NotFoundException('Job not found.');
    job.closedAt = null;
    await this.jobs.save(job);
    return { id, closedAt: null };
  }
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

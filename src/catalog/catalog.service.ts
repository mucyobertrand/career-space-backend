import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CatalogKind } from '../common/enums';
import { buildPage, decodeCursor, Page } from '../common/cursor';
import { clampLimit } from '../common/dto/pagination.dto';
import {
  CatalogItem,
  Category,
  Lesson,
  LessonProgress,
  PopularTag,
} from '../database/entities/catalog.entity';
import { serializeCatalogItem } from './catalog.serializer';
import { SearchCatalogDto } from './dto/search-catalog.dto';

@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(CatalogItem)
    private readonly items: Repository<CatalogItem>,
    @InjectRepository(Lesson) private readonly lessons: Repository<Lesson>,
    @InjectRepository(LessonProgress)
    private readonly progress: Repository<LessonProgress>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(PopularTag) private readonly tags: Repository<PopularTag>,
  ) {}

  /**
   * GET /catalog/sections — Home renders three carousels, so this returns all
   * three in ONE request rather than making the client fire three.
   */
  async sections() {
    const [rows, tags] = await Promise.all([
      this.items.find({
        where: { published: true },
        relations: { category: true },
        order: { position: 'ASC' },
      }),
      this.tags.find({ order: { position: 'ASC' } }),
    ]);

    const of = (kind: CatalogKind) =>
      rows.filter((r) => r.kind === kind).map((r) => serializeCatalogItem(r));

    return {
      sections: [
        {
          key: CatalogKind.Course,
          title: 'Courses',
          items: of(CatalogKind.Course),
        },
        {
          key: CatalogKind.Lecture,
          title: 'Lectures',
          items: of(CatalogKind.Lecture),
        },
        {
          key: CatalogKind.OnTop,
          title: 'On Top',
          items: of(CatalogKind.OnTop),
        },
      ],
      popularTags: tags.map((t) => t.label),
    };
  }

  /** GET /catalog/:id — includes lessons with this user's completion state. */
  async findOne(id: string, userId: string) {
    const item = await this.items.findOne({
      where: { id },
      relations: { category: true, lessons: true },
    });
    if (!item) throw new NotFoundException('We could not find that item.');

    const doneLessonIds = await this.doneLessonIds(
      userId,
      (item.lessons ?? []).map((l) => l.id),
    );

    return serializeCatalogItem(item, { doneLessonIds, includeLessons: true });
  }

  /** GET /catalog/search */
  async search(dto: SearchCatalogDto): Promise<Page<unknown>> {
    const limit = clampLimit(dto.limit);
    const cursor = decodeCursor(dto.cursor);

    const qb = this.items
      .createQueryBuilder('item')
      .leftJoinAndSelect('item.category', 'category')
      .where('item.published = true');

    if (dto.q) {
      // Case-insensitive across the fields the client's own filter searches.
      qb.andWhere(
        `(item.title ILIKE :q OR item.description ILIKE :q OR category.title ILIKE :q OR item.level::text ILIKE :q)`,
        { q: `%${dto.q}%` },
      );
    }

    const kinds = toArray(dto.kind);
    if (kinds.length) qb.andWhere('item.kind IN (:...kinds)', { kinds });

    const levels = toArray(dto.level);
    if (levels.length) qb.andWhere('item.level IN (:...levels)', { levels });

    const tags = toArray(dto.tag);
    if (tags.length) {
      // Postgres array overlap: any of the requested tags.
      qb.andWhere('item.tags && :tags', { tags });
    }

    if (cursor) {
      qb.andWhere('item.id > :cursorId', { cursorId: cursor.id });
    }

    // Stable order is required for cursor paging to be correct.
    const rows = await qb
      .orderBy('item.id', 'ASC')
      .take(limit + 1)
      .getMany();

    const page = buildPage(rows, limit, (r) => ({ id: r.id }));
    return {
      data: page.data.map((r) => serializeCatalogItem(r)),
      page: page.page,
    };
  }

  /** GET /categories — `count` must be published items only. */
  async listCategories() {
    // One grouped query rather than N counts. LEFT JOIN so categories with no
    // published items still appear, with a count of 0.
    const rows = await this.categories
      .createQueryBuilder('category')
      .leftJoin('category.items', 'item', 'item.published = :published', {
        published: true,
      })
      .select('category.id', 'id')
      .addSelect('category.title', 'title')
      .addSelect('COUNT(item.id)', 'count')
      .groupBy('category.id')
      .addGroupBy('category.title')
      .orderBy('category.title', 'ASC')
      .getRawMany<{ id: string; title: string; count: string }>();

    return {
      // COUNT comes back as a string from pg — cast it, or the client compares
      // "10" > "9" as strings.
      data: rows.map((c) => ({
        id: c.id,
        title: c.title,
        count: Number(c.count),
      })),
    };
  }

  /**
   * PUT /catalog/:itemId/lessons/:lessonId/progress
   *
   * Returns the recomputed counts so the details screen's progress bar updates
   * without a refetch.
   */
  async setLessonProgress(
    itemId: string,
    lessonId: string,
    userId: string,
    done: boolean,
  ) {
    const lesson = await this.lessons.findOne({
      where: { id: lessonId, itemId },
    });
    if (!lesson) throw new NotFoundException('Lesson not found.');

    await this.progress.upsert(
      { userId, lessonId, done },
      { conflictPaths: ['userId', 'lessonId'] },
    );

    const all = await this.lessons.find({ where: { itemId } });
    const doneIds = await this.doneLessonIds(
      userId,
      all.map((l) => l.id),
    );

    return { done, completedCount: doneIds.size, totalCount: all.length };
  }

  /** Lesson ids this user has completed, from the given candidate set. */
  private async doneLessonIds(
    userId: string,
    lessonIds: string[],
  ): Promise<Set<string>> {
    if (!lessonIds.length) return new Set();
    const rows = await this.progress.find({
      where: { userId, lessonId: In(lessonIds), done: true },
    });
    return new Set(rows.map((r) => r.lessonId));
  }
}

/** Query params may arrive as a single value or repeated. Normalise. */
function toArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

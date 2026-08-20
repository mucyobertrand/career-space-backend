import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CatalogKind, FavoriteKind } from '../common/enums';
import { serializeCatalogItem } from '../catalog/catalog.serializer';
import { CatalogItem } from '../database/entities/catalog.entity';
import { Favorite } from '../database/entities/engagement.entity';
import { Job } from '../database/entities/job.entity';
import { serializeJob } from '../jobs/job.serializer';

/** FavoriteKind → the CatalogKind it refers to. `job` has no catalog kind. */
const CATALOG_KIND_FOR: Partial<Record<FavoriteKind, CatalogKind>> = {
  [FavoriteKind.Course]: CatalogKind.Course,
  [FavoriteKind.Lecture]: CatalogKind.Lecture,
  [FavoriteKind.OnTop]: CatalogKind.OnTop,
};

@Injectable()
export class FavoritesService {
  constructor(
    @InjectRepository(Favorite)
    private readonly favorites: Repository<Favorite>,
    @InjectRepository(CatalogItem)
    private readonly items: Repository<CatalogItem>,
    @InjectRepository(Job) private readonly jobs: Repository<Job>,
  ) {}

  /**
   * GET /favorites — grouped, with FULL objects rather than ids.
   *
   * The Favorites screen renders cards directly, so returning ids would force
   * it into an N+1 fetch before it could draw anything.
   */
  async list(userId: string) {
    const rows = await this.favorites.find({ where: { userId } });

    const idsOf = (kind: FavoriteKind) =>
      rows.filter((r) => r.kind === kind).map((r) => r.targetId);

    const [courses, lectures, ontop, jobs] = await Promise.all([
      this.itemsByIds(idsOf(FavoriteKind.Course)),
      this.itemsByIds(idsOf(FavoriteKind.Lecture)),
      this.itemsByIds(idsOf(FavoriteKind.OnTop)),
      this.jobsByIds(idsOf(FavoriteKind.Job)),
    ]);

    return {
      jobs: jobs.map((j) => serializeJob(j, false)),
      courses: courses.map((c) => serializeCatalogItem(c)),
      lectures: lectures.map((c) => serializeCatalogItem(c)),
      ontop: ontop.map((c) => serializeCatalogItem(c)),
    };
  }

  /** POST /favorites — idempotent: favouriting twice is not an error. */
  async add(userId: string, kind: FavoriteKind, targetId: string) {
    await this.assertTargetExists(kind, targetId);

    const existing = await this.favorites.findOne({
      where: { userId, kind, targetId },
    });
    if (existing) return { created: false };

    await this.favorites.save(
      this.favorites.create({ userId, kind, targetId }),
    );
    return { created: true };
  }

  /** DELETE /favorites/:kind/:id — also idempotent. */
  async remove(userId: string, kind: FavoriteKind, targetId: string) {
    await this.favorites.delete({ userId, kind, targetId });
  }

  /**
   * Favorites are polymorphic with no foreign key (they span two tables), so
   * referential integrity is enforced here instead of by the database.
   */
  private async assertTargetExists(kind: FavoriteKind, targetId: string) {
    if (kind === FavoriteKind.Job) {
      const job = await this.jobs.findOne({ where: { id: targetId } });
      if (!job) throw new BadRequestException('That job does not exist.');
      return;
    }

    const item = await this.items.findOne({ where: { id: targetId } });
    if (!item) throw new BadRequestException('That item does not exist.');

    const expected = CATALOG_KIND_FOR[kind];
    if (expected && item.kind !== expected) {
      throw new BadRequestException(
        `That item is a ${item.kind}, not a ${kind}.`,
      );
    }
  }

  private async itemsByIds(ids: string[]): Promise<CatalogItem[]> {
    if (!ids.length) return [];
    return this.items.find({
      where: { id: In(ids) },
      relations: { category: true },
    });
  }

  private async jobsByIds(ids: string[]): Promise<Job[]> {
    if (!ids.length) return [];
    return this.jobs.find({
      where: { id: In(ids) },
      relations: { company: true },
    });
  }
}

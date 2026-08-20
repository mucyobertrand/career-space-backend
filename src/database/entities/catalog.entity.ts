import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { Accent, CatalogKind, Level } from '../../common/enums';
import { User } from './user.entity';

@Entity('categories')
export class Category {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column()
  title: string;

  @Index({ unique: true })
  @Column()
  slug: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @OneToMany(() => CatalogItem, (i) => i.category)
  items: Relation<CatalogItem[]>;
}

/** Chips on Home and the Popular Search row. `position` drives display order. */
@Entity('popular_tags')
export class PopularTag {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column()
  label: string;

  @Column({ type: 'int', default: 0 })
  position: number;
}

/**
 * Courses, lectures and "on top" items share one table because a single client
 * route (app/details/[id].tsx) resolves any of them by id alone — so ids must
 * be unique across all three kinds (INTEGRATION.md §3).
 */
@Entity('catalog_items')
@Index(['kind', 'published', 'position'])
export class CatalogItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: CatalogKind })
  kind: CatalogKind;

  @Column()
  title: string;

  @Column()
  imageUrl: string;

  /** Minor units (cents). Never a float for money. */
  @Column({ type: 'int' })
  priceAmount: number;

  @Column({ type: 'char', length: 3, default: 'USD' })
  priceCurrency: string;

  @Column({ type: 'int' })
  durationMinutes: number;

  @Column({
    type: 'numeric',
    precision: 2,
    scale: 1,
    default: 0,
    transformer: { to: (v: number) => v, from: (v: string) => Number(v) },
  })
  rating: number;

  @Column({ type: 'int', default: 0 })
  studentCount: number;

  @Column({ type: 'enum', enum: Accent })
  accent: Accent;

  @Column({ type: 'enum', enum: Level })
  level: Level;

  @Column({ type: 'text' })
  description: string;

  /** Matched against PopularTag labels for the Home filter chips. */
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  tags: string[];

  @Index()
  @Column({ type: 'uuid' })
  categoryId: string;

  @Column({ default: true })
  published: boolean;

  @Column({ type: 'int', default: 0 })
  position: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne(() => Category, (c) => c.items)
  @JoinColumn({ name: 'categoryId' })
  category: Relation<Category>;

  @OneToMany(() => Lesson, (l) => l.item)
  lessons: Relation<Lesson[]>;
}

@Entity('lessons')
@Index(['itemId', 'position'])
export class Lesson {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  itemId: string;

  @Column()
  title: string;

  @Column({ type: 'int' })
  durationMinutes: number;

  @Column({ type: 'int', default: 0 })
  position: number;

  @ManyToOne(() => CatalogItem, (i) => i.lessons, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'itemId' })
  item: Relation<CatalogItem>;

  @OneToMany(() => LessonProgress, (p) => p.lesson)
  progress: Relation<LessonProgress[]>;
}

/**
 * Per-user completion, keyed on (userId, lessonId).
 * Absence of a row means not done — no need to pre-create rows on enrolment.
 */
@Entity('lesson_progress')
export class LessonProgress {
  @PrimaryColumn({ type: 'uuid' })
  userId: string;

  @PrimaryColumn({ type: 'uuid' })
  lessonId: string;

  @Column({ default: false })
  done: boolean;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne(() => User, (u) => u.lessonProgress, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: Relation<User>;

  @ManyToOne(() => Lesson, (l) => l.progress, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lessonId' })
  lesson: Relation<Lesson>;
}

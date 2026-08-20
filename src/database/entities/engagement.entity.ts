import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import {
  Accent,
  FavoriteKind,
  NotificationType,
  TargetKind,
} from '../../common/enums';
import { User } from './user.entity';

/**
 * Polymorphic by design: `targetId` points at a CatalogItem or a Job depending
 * on `kind`. No foreign key, because it spans two tables — integrity is
 * enforced in the service layer. Mirrors the client's `kind:id` namespacing in
 * context/FavoritesContext.tsx.
 */
@Entity('favorites')
@Unique(['userId', 'kind', 'targetId'])
@Index(['userId', 'kind'])
export class Favorite {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'enum', enum: FavoriteKind })
  kind: FavoriteKind;

  @Column({ type: 'uuid' })
  targetId: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => User, (u) => u.favorites, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: Relation<User>;
}

@Entity('notifications')
// Supports both the paginated list and the unreadCount badge without a scan.
@Index(['userId', 'createdAt'])
@Index(['userId', 'read'])
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  /** Named `body`, not `notifications` — see INTEGRATION.md §10.7. */
  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'enum', enum: NotificationType })
  type: NotificationType;

  @Column({ default: false })
  read: boolean;

  /** Optional deep-link target so tapping a push lands on the right screen. */
  @Column({ type: 'enum', enum: TargetKind, nullable: true })
  targetKind: TargetKind | null;

  @Column({ type: 'uuid', nullable: true })
  targetId: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => User, (u) => u.notifications, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: Relation<User>;
}

@Entity('portfolio_projects')
@Index(['userId', 'position'])
export class PortfolioProject {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column()
  title: string;

  @Column()
  category: string;

  @Column()
  year: string;

  @Column()
  imageUrl: string;

  @Column({ type: 'enum', enum: Accent })
  accent: Accent;

  @Column({ type: 'int', default: 0 })
  position: number;

  @ManyToOne(() => User, (u) => u.portfolio, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: Relation<User>;
}

/**
 * Reviews *of* a user, written by mentors and colleagues.
 * See INTEGRATION.md §18.4 — confirm this is the intended direction before
 * building a review-writing flow on top of it.
 */
@Entity('reviews')
@Index(['subjectId', 'createdAt'])
export class Review {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  subjectId: string;

  @Column()
  author: string;

  @Column()
  role: string;

  /** 1..5. Validated in the service layer. */
  @Column({ type: 'int' })
  rating: number;

  @Column({ type: 'text' })
  text: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => User, (u) => u.reviews, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'subjectId' })
  subject: Relation<User>;
}

/**
 * Idempotency-Key storage (INTEGRATION.md §9).
 *
 * Redis is the faster home for this; the table exists so replays survive a
 * Redis flush. Prune rows older than 24h on a schedule.
 */
@Entity('idempotency_keys')
export class IdempotencyKey {
  @PrimaryColumn()
  key: string;

  @Column({ type: 'uuid', nullable: true })
  userId: string | null;

  /** SHA-256 of method + path + body, to detect key reuse with a different body. */
  @Column()
  requestHash: string;

  @Column({ type: 'int' })
  responseStatus: number;

  @Column({ type: 'jsonb' })
  responseBody: unknown;

  @Index()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

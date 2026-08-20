import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { DevicePlatform, SocialProvider, UserRole } from '../../common/enums';
import {
  Favorite,
  Notification,
  PortfolioProject,
  Review,
} from './engagement.entity';
import { LessonProgress } from './catalog.entity';
import { Application } from './job.entity';
import { Task } from './task.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column()
  email!: string;

  @Index({ unique: true })
  @Column()
  username!: string;

  /**
   * Argon2id hash. Null for accounts created purely through Google or Apple —
   * those users have no password until they set one.
   *
   * Never selected by default: `select: false` keeps it out of every
   * `find()` result, so it cannot leak through a serializer by accident.
   */
  @Column({ type: 'varchar', nullable: true, select: false })
  passwordHash!: string | null;

  /**
   * Defaults to `user`. There is no endpoint that grants `admin` — that would
   * be a privilege-escalation hole. Use the make-admin CLI script.
   */
  @Column({ type: 'enum', enum: UserRole, default: UserRole.User })
  role!: UserRole;

  /** Set once the address is confirmed. Social sign-ups arrive verified. */
  @Column({ type: 'timestamptz', nullable: true })
  emailVerifiedAt!: Date | null;

  @Column()
  name!: string;

  @Column()
  firstName!: string;

  @Column({ default: '' })
  title!: string;

  @Column({ type: 'varchar', nullable: true })
  avatarUrl!: string | null;

  // Denormalised counters shown on Home and Profile. Recompute on write rather
  // than aggregating on every read — they are displayed, never filtered on.
  // `numeric` comes back as a string from pg, so transform it explicitly.
  @Column({
    type: 'numeric',
    precision: 2,
    scale: 1,
    default: 0,
    transformer: { to: (v: number) => v, from: (v: string) => Number(v) },
  })
  rating!: number;

  @Column({ type: 'int', default: 0 })
  coursesCompleted!: number;

  @Column({ type: 'int', default: 0 })
  hoursLearned!: number;

  @Column({ default: true })
  pushEnabled!: boolean;

  @Column({ default: false })
  emailDigestEnabled!: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;

  /** Soft delete. DELETE /me returns 202 and purges asynchronously (§16). */
  @Index()
  @Column({ type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;

  @OneToOne(() => Cv, (cv) => cv.user)
  cv!: Relation<Cv>;

  @OneToMany(() => RefreshToken, (t) => t.user)
  refreshTokens!: Relation<RefreshToken[]>;

  @OneToMany(() => SocialAccount, (a) => a.user)
  socialAccounts!: Relation<SocialAccount[]>;

  @OneToMany(() => Favorite, (f) => f.user)
  favorites!: Relation<Favorite[]>;

  @OneToMany(() => Task, (t) => t.user)
  tasks!: Relation<Task[]>;

  @OneToMany(() => Notification, (n) => n.user)
  notifications!: Relation<Notification[]>;

  @OneToMany(() => Application, (a) => a.user)
  applications!: Relation<Application[]>;

  @OneToMany(() => Device, (d) => d.user)
  devices!: Relation<Device[]>;

  @OneToMany(() => LessonProgress, (p) => p.user)
  lessonProgress!: Relation<LessonProgress[]>;

  @OneToMany(() => PortfolioProject, (p) => p.user)
  portfolio!: Relation<PortfolioProject[]>;

  @OneToMany(() => Review, (r) => r.subject)
  reviews!: Relation<Review[]>;
}

@Entity('cvs')
export class Cv {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column({ type: 'uuid' })
  userId!: string;

  @Column()
  fileName!: string;

  @Column()
  url!: string;

  @Column({ type: 'int', default: 0 })
  views!: number;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;

  @OneToOne(() => User, (u) => u.cv, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: Relation<User>;
}

/**
 * One row per CV view. GET /me/analytics aggregates these into a daily series.
 * If this grows large, roll it up nightly into a daily counts table rather than
 * scanning raw events on every profile load.
 */
@Entity('cv_views')
@Index(['userId', 'viewedAt'])
export class CvView {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  viewedAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: Relation<User>;
}

@Entity('devices')
export class Device {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  @Index({ unique: true })
  @Column()
  expoPushToken!: string;

  @Column({ type: 'enum', enum: DevicePlatform })
  platform!: DevicePlatform;

  @Column()
  appVersion!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  lastSeenAt!: Date;

  @ManyToOne(() => User, (u) => u.devices, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: Relation<User>;
}

/**
 * A verified Google or Apple identity linked to a local account.
 *
 * Keyed on (provider, providerUserId) — the provider's stable subject claim,
 * NOT the email. Emails change, and Apple's Hide-My-Email relay addresses can
 * be revoked; the `sub` is the only durable identifier either provider gives.
 */
@Entity('social_accounts')
@Unique(['provider', 'providerUserId'])
export class SocialAccount {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  @Column({ type: 'enum', enum: SocialProvider })
  provider!: SocialProvider;

  /** The `sub` claim from the provider's verified ID token. */
  @Column()
  providerUserId!: string;

  /** Email as the provider reported it at link time, for auditing. */
  @Column({ type: 'varchar', nullable: true })
  providerEmail!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => User, (u) => u.socialAccounts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: Relation<User>;
}

/**
 * Rotating refresh tokens.
 *
 * `familyId` groups a rotation chain. Presenting an already-used token means it
 * was stolen and replayed, so the whole family is revoked rather than just that
 * token — which is why `usedAt` is recorded instead of the row being deleted.
 */
@Entity('refresh_tokens')
export class RefreshToken {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  /** SHA-256 of the token. Storing the token itself would defeat the point. */
  @Index({ unique: true })
  @Column()
  tokenHash!: string;

  @Index()
  @Column({ type: 'uuid' })
  familyId!: string;

  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  usedAt!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => User, (u) => u.refreshTokens, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: Relation<User>;
}

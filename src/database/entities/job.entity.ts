import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import {
  Accent,
  ApplicationStatus,
  JobLevel,
  JobType,
  SalaryPeriod,
} from '../../common/enums';
import { User } from './user.entity';

@Entity('companies')
export class Company {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column()
  name!: string;

  /** Absolute HTTPS URL to a bitmap logo. */
  @Column({ type: 'varchar', nullable: true })
  logoUrl!: string | null;

  /**
   * Ionicons glyph, e.g. "logo-apple". Preferred when the icon set covers the
   * brand — avoids hosting artwork and sidesteps trademark questions.
   * components/JobCard.tsx prefers this over logoUrl when both are present.
   */
  @Column({ type: 'varchar', nullable: true })
  logoIcon!: string | null;

  @OneToMany(() => Job, (j) => j.company)
  jobs!: Relation<Job[]>;
}

@Entity('jobs')
@Index(['type', 'level'])
export class Job {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  companyId!: string;

  @Column()
  title!: string;

  @Column()
  location!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'enum', enum: JobType })
  type!: JobType;

  @Column({ type: 'enum', enum: JobLevel })
  level!: JobLevel;

  @Column({ type: 'int' })
  salaryMin!: number;

  @Column({ type: 'int' })
  salaryMax!: number;

  @Column({ type: 'char', length: 3, default: 'USD' })
  salaryCurrency!: string;

  @Column({ type: 'enum', enum: SalaryPeriod, default: SalaryPeriod.Year })
  salaryPeriod!: SalaryPeriod;

  @Column({ type: 'enum', enum: Accent })
  accent!: Accent;

  /** Client renders "2 days ago" from this — never send a relative string. */
  @Index()
  @Column({ type: 'timestamptz', default: () => 'now()' })
  postedAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  closedAt!: Date | null;

  @ManyToOne(() => Company, (c) => c.jobs)
  @JoinColumn({ name: 'companyId' })
  company!: Relation<Company>;

  @OneToMany(() => Application, (a) => a.job)
  applications!: Relation<Application[]>;
}

@Entity('applications')
// Enforces the 409 already_applied case in the database, so a race between two
// retries of POST /jobs/{id}/apply cannot create duplicates.
@Unique(['userId', 'jobId'])
export class Application {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  @Column({ type: 'uuid' })
  jobId!: string;

  @Column({
    type: 'enum',
    enum: ApplicationStatus,
    default: ApplicationStatus.Submitted,
  })
  status!: ApplicationStatus;

  @Column({ type: 'text', nullable: true })
  coverLetter!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  submittedAt!: Date;

  @ManyToOne(() => User, (u) => u.applications, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: Relation<User>;

  @ManyToOne(() => Job, (j) => j.applications, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'jobId' })
  job!: Relation<Job>;
}

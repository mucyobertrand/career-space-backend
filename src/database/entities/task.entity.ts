import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { Accent, TaskMode } from '../../common/enums';
import { User } from './user.entity';

/**
 * A calendar item. Backs app/(tabs)/calendar.tsx and components/MiniCalendar.tsx.
 *
 * Times are stored as `timestamptz`. The API returns ISO-with-offset plus a
 * `localDate` computed in the caller's X-Timezone — see INTEGRATION.md §3.
 * Never store a bare date for a timed event: a 22:00 task would land on the
 * wrong calendar day for anyone east of GMT.
 */
@Entity('tasks')
// Serves both the from/to range query and the datesWithTasks dot list.
@Index(['userId', 'startsAt'])
export class Task {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @Column()
  title!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'timestamptz' })
  startsAt!: Date;

  @Column({ type: 'timestamptz' })
  endsAt!: Date;

  @Column({ type: 'int', default: 1 })
  taskCount!: number;

  @Column({ type: 'enum', enum: TaskMode })
  mode!: TaskMode;

  @Column({ default: true })
  unread!: boolean;

  @Column({ type: 'enum', enum: Accent })
  accent!: Accent;

  /** Illustration keys the client maps to bundled art (Vector*.png). */
  @Column()
  illustrationPrimary!: string;

  @Column()
  illustrationSecondary!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;

  @ManyToOne(() => User, (u) => u.tasks, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: Relation<User>;
}

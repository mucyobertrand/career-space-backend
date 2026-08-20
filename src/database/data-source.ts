import 'reflect-metadata';
import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import {
  CatalogItem,
  Category,
  Lesson,
  LessonProgress,
  PopularTag,
} from './entities/catalog.entity';
import {
  Favorite,
  IdempotencyKey,
  Notification,
  PortfolioProject,
  Review,
} from './entities/engagement.entity';
import { Application, Company, Job } from './entities/job.entity';
import { Task } from './entities/task.entity';
import {
  Cv,
  CvView,
  Device,
  RefreshToken,
  SocialAccount,
  User,
} from './entities/user.entity';

config();

/**
 * Every entity, registered once. Both this DataSource (used by the TypeORM CLI
 * for migrations and by the seed script) and the Nest TypeOrmModule import it,
 * so there is a single place to add a new entity.
 */
export const entities = [
  User,
  SocialAccount,
  RefreshToken,
  Cv,
  CvView,
  Device,
  Category,
  PopularTag,
  CatalogItem,
  Lesson,
  LessonProgress,
  Task,
  Company,
  Job,
  Application,
  Favorite,
  Notification,
  PortfolioProject,
  Review,
  IdempotencyKey,
];

/**
 * CLI DataSource. `npm run migration:generate` and `migration:run` read this.
 *
 * synchronize is deliberately false everywhere, including development:
 * TypeORM's auto-sync silently drops columns it thinks are unused, which is how
 * people lose data locally and then ship a schema nobody reviewed. Migrations
 * are the only path to a schema change here.
 */
/**
 * Connection settings for the PostgreSQL instance running on this machine.
 *
 * Discrete fields rather than a single connection URL: a URL needs the password
 * percent-encoded, which silently breaks on characters like @ : / ? # — a
 * common and hard-to-spot cause of "password authentication failed". These are
 * passed through verbatim.
 */
export const dbConfig = {
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'careerspace',
};

export const AppDataSource = new DataSource({
  type: 'postgres',
  ...dbConfig,
  entities,
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false,
  logging:
    process.env.NODE_ENV === 'development'
      ? ['error', 'warn', 'migration']
      : ['error'],
});

// NOTE: deliberately no `export default AppDataSource`. The TypeORM CLI rejects
// a data-source file that exports more than one DataSource instance, and a
// named + default export of the same object counts as two.

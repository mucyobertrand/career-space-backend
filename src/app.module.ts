import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { AllExceptionsFilter } from './common/http-exception.filter';
import { entities } from './database/data-source';
import { DevicesModule } from './devices/devices.module';
import { FavoritesModule } from './favorites/favorites.module';
import { JobsModule } from './jobs/jobs.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ProfileModule } from './profile/profile.module';
import { TasksModule } from './tasks/tasks.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),

    // Registers JwtAuthGuard globally — every route needs an access token
    // unless marked @Public(). Also serves /auth/*.
    AuthModule,

    // Uploads are stored on this machine and served from it — no S3, no CDN.
    // serveRoot is excluded from the global /v1 prefix by design: asset URLs
    // are stored in the database and should not move when the API version does.
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), process.env.UPLOAD_DIR ?? './uploads'),
      serveRoot: '/uploads',
      serveStaticOptions: {
        index: false,
        // Filenames are content-hashed on upload, so they can cache forever.
        maxAge: '1y',
        immutable: true,
      },
    }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const password = config.get<string>('DB_PASSWORD');
        if (typeof password !== 'string' || password.length === 0) {
          // pg reports a missing password as
          // "SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string",
          // which says nothing about the cause. Fail with something actionable.
          throw new Error(
            'DB_PASSWORD is empty in .env. Set your PostgreSQL password — see SETUP.md §3.',
          );
        }

        return {
          type: 'postgres' as const,
          host: config.get<string>('DB_HOST') ?? 'localhost',
          port: Number(config.get<string>('DB_PORT') ?? 5432),
          username: config.get<string>('DB_USERNAME') ?? 'postgres',
          password,
          database: config.get<string>('DB_NAME') ?? 'careerspace',
          entities,
          synchronize: false,
          // Fail fast instead of retrying ten times behind a blocked bootstrap.
          retryAttempts: 2,
          retryDelay: 1000,
        };
      },
    }),
    // Default bucket for reads (INTEGRATION.md §6). Tighter per-route buckets
    // are applied with @Throttle() on the controllers that need them.
    ThrottlerModule.forRoot([{ name: 'read', ttl: 60_000, limit: 120 }]),

    // Feature modules.
    UsersModule,
    CatalogModule,
    JobsModule,
    TasksModule,
    FavoritesModule,
    NotificationsModule,
    ProfileModule,
    DevicesModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // One error envelope for every non-2xx (INTEGRATION.md §5).
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    // Applies the throttler globally so a route without @Throttle still has a
    // limit rather than being unbounded.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}

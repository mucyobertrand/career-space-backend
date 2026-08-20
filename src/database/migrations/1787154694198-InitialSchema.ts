import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1787154694198 implements MigrationInterface {
  name = 'InitialSchema1787154694198';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."favorites_kind_enum" AS ENUM('course', 'lecture', 'ontop', 'job')`,
    );
    await queryRunner.query(
      `CREATE TABLE "favorites" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "kind" "public"."favorites_kind_enum" NOT NULL, "targetId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_638e5a7aba291c989c0fd965a3b" UNIQUE ("userId", "kind", "targetId"), CONSTRAINT "PK_890818d27523748dd36a4d1bdc8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2ea553bf686f99458a010dc497" ON "favorites"  ("userId", "kind") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."notifications_type_enum" AS ENUM('reminder', 'message', 'award', 'job', 'system')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."notifications_targetkind_enum" AS ENUM('catalog', 'job', 'task')`,
    );
    await queryRunner.query(
      `CREATE TABLE "notifications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "body" text NOT NULL, "type" "public"."notifications_type_enum" NOT NULL, "read" boolean NOT NULL DEFAULT false, "targetKind" "public"."notifications_targetkind_enum", "targetId" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d60c47e715847c8aa792ba6d1e" ON "notifications"  ("userId", "read") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_21e65af2f4f242d4c85a92aff4" ON "notifications"  ("userId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."portfolio_projects_accent_enum" AS ENUM('lime', 'limeSoft', 'lilac', 'purple', 'periwinkle', 'amber', 'gold', 'coral', 'ember')`,
    );
    await queryRunner.query(
      `CREATE TABLE "portfolio_projects" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "title" character varying NOT NULL, "category" character varying NOT NULL, "year" character varying NOT NULL, "imageUrl" character varying NOT NULL, "accent" "public"."portfolio_projects_accent_enum" NOT NULL, "position" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_aafa8e5cadcfcc5746510e8666d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_27ada8f4658fa072b9230de548" ON "portfolio_projects"  ("userId", "position") `,
    );
    await queryRunner.query(
      `CREATE TABLE "reviews" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "subjectId" uuid NOT NULL, "author" character varying NOT NULL, "role" character varying NOT NULL, "rating" integer NOT NULL, "text" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_231ae565c273ee700b283f15c1d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7e5079593c3f8336b31f0dd3c7" ON "reviews"  ("subjectId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "idempotency_keys" ("key" character varying NOT NULL, "userId" uuid, "requestHash" character varying NOT NULL, "responseStatus" integer NOT NULL, "responseBody" jsonb NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_0afd83cbf08c9d12089a9bffc5e" PRIMARY KEY ("key"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_39829cdd18d40184d32a8a4abe" ON "idempotency_keys"  ("createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "companies" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "logoUrl" character varying, "logoIcon" character varying, CONSTRAINT "PK_d4bc3e82a314fa9e29f652c2c22" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_3dacbb3eb4f095e29372ff8e13" ON "companies"  ("name") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."jobs_type_enum" AS ENUM('Full-time', 'Hybrid', 'Remotely', 'Part-time', 'Contract')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."jobs_level_enum" AS ENUM('Junior', 'Middle', 'Middle+', 'Senior')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."jobs_salaryperiod_enum" AS ENUM('year', 'month', 'day', 'hour')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."jobs_accent_enum" AS ENUM('lime', 'limeSoft', 'lilac', 'purple', 'periwinkle', 'amber', 'gold', 'coral', 'ember')`,
    );
    await queryRunner.query(
      `CREATE TABLE "jobs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "companyId" uuid NOT NULL, "title" character varying NOT NULL, "location" character varying NOT NULL, "description" text NOT NULL, "type" "public"."jobs_type_enum" NOT NULL, "level" "public"."jobs_level_enum" NOT NULL, "salaryMin" integer NOT NULL, "salaryMax" integer NOT NULL, "salaryCurrency" character(3) NOT NULL DEFAULT 'USD', "salaryPeriod" "public"."jobs_salaryperiod_enum" NOT NULL DEFAULT 'year', "accent" "public"."jobs_accent_enum" NOT NULL, "postedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "closedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_cf0a6c42b72fcc7f7c237def345" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6ce4483dc65ed9d2e171269d80" ON "jobs"  ("companyId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_41803e98fece1dd8d35b86cb51" ON "jobs"  ("postedAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_61134aefae9a1217783cbc07b9" ON "jobs"  ("type", "level") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."applications_status_enum" AS ENUM('submitted', 'reviewing', 'rejected', 'accepted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "applications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "jobId" uuid NOT NULL, "status" "public"."applications_status_enum" NOT NULL DEFAULT 'submitted', "coverLetter" text, "submittedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_a2722f28b8d617c3696c8c125b8" UNIQUE ("userId", "jobId"), CONSTRAINT "PK_938c0a27255637bde919591888f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_90ad8bec24861de0180f638b9c" ON "applications"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."tasks_mode_enum" AS ENUM('Online', 'In person')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."tasks_accent_enum" AS ENUM('lime', 'limeSoft', 'lilac', 'purple', 'periwinkle', 'amber', 'gold', 'coral', 'ember')`,
    );
    await queryRunner.query(
      `CREATE TABLE "tasks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "title" character varying NOT NULL, "description" text NOT NULL, "startsAt" TIMESTAMP WITH TIME ZONE NOT NULL, "endsAt" TIMESTAMP WITH TIME ZONE NOT NULL, "taskCount" integer NOT NULL DEFAULT '1', "mode" "public"."tasks_mode_enum" NOT NULL, "unread" boolean NOT NULL DEFAULT true, "accent" "public"."tasks_accent_enum" NOT NULL, "illustrationPrimary" character varying NOT NULL, "illustrationSecondary" character varying NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_8d12ff38fcc62aaba2cab748772" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9ada8a92bfcb0579f648bf1539" ON "tasks"  ("userId", "startsAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "username" character varying NOT NULL, "passwordHash" character varying, "emailVerifiedAt" TIMESTAMP WITH TIME ZONE, "name" character varying NOT NULL, "firstName" character varying NOT NULL, "title" character varying NOT NULL DEFAULT '', "avatarUrl" character varying, "rating" numeric(2,1) NOT NULL DEFAULT '0', "coursesCompleted" integer NOT NULL DEFAULT '0', "hoursLearned" integer NOT NULL DEFAULT '0', "pushEnabled" boolean NOT NULL DEFAULT true, "emailDigestEnabled" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_97672ac88f789774dd47f7c8be" ON "users"  ("email") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_fe0bb3f6520ee0469504521e71" ON "users"  ("username") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2a32f641edba1d0f973c19cc94" ON "users"  ("deletedAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "cvs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "fileName" character varying NOT NULL, "url" character varying NOT NULL, "views" integer NOT NULL DEFAULT '0', "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "REL_4fd87fe6ca0c1701dd320bbf64" UNIQUE ("userId"), CONSTRAINT "PK_e7d8a4d55eb4e7a2e43bea8d83a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_4fd87fe6ca0c1701dd320bbf64" ON "cvs"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "cv_views" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "viewedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_38a01dc31c522895239be8ca870" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2a1dccabd07ed829f9efee51b3" ON "cv_views"  ("userId", "viewedAt") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."devices_platform_enum" AS ENUM('ios', 'android', 'web')`,
    );
    await queryRunner.query(
      `CREATE TABLE "devices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "expoPushToken" character varying NOT NULL, "platform" "public"."devices_platform_enum" NOT NULL, "appVersion" character varying NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "lastSeenAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_b1514758245c12daf43486dd1f0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e8a5d59f0ac3040395f159507c" ON "devices"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_a27558974b99de015b08b52c13" ON "devices"  ("expoPushToken") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."social_accounts_provider_enum" AS ENUM('google', 'apple')`,
    );
    await queryRunner.query(
      `CREATE TABLE "social_accounts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "provider" "public"."social_accounts_provider_enum" NOT NULL, "providerUserId" character varying NOT NULL, "providerEmail" character varying, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_e2851f6842b0fa1d9e030cb8355" UNIQUE ("provider", "providerUserId"), CONSTRAINT "PK_e9e58d2d8e9fafa20af914d9750" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7de933c3670ec71c68aca0afd5" ON "social_accounts"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "refresh_tokens" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "tokenHash" character varying NOT NULL, "familyId" uuid NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "usedAt" TIMESTAMP WITH TIME ZONE, "revokedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_610102b60fea1455310ccd299d" ON "refresh_tokens"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_c25bc63d248ca90e8dcc1d92d0" ON "refresh_tokens"  ("tokenHash") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_40e9a8b923a1b3fb4429a5c624" ON "refresh_tokens"  ("familyId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_56b91d98f71e3d1b649ed6e9f3" ON "refresh_tokens"  ("expiresAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "categories" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying NOT NULL, "slug" character varying NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_24dbc6126a28ff948da33e97d3b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_aa79448dc3e959720ab4c13651" ON "categories"  ("title") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_420d9f679d41281f282f5bc7d0" ON "categories"  ("slug") `,
    );
    await queryRunner.query(
      `CREATE TABLE "popular_tags" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "label" character varying NOT NULL, "position" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_cea8a339346912053f3f5d33bfb" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_64f71c8b084bd0bf7de451f1db" ON "popular_tags"  ("label") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."catalog_items_kind_enum" AS ENUM('course', 'lecture', 'ontop')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."catalog_items_accent_enum" AS ENUM('lime', 'limeSoft', 'lilac', 'purple', 'periwinkle', 'amber', 'gold', 'coral', 'ember')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."catalog_items_level_enum" AS ENUM('Beginner', 'Intermediate', 'Advanced')`,
    );
    await queryRunner.query(
      `CREATE TABLE "catalog_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "kind" "public"."catalog_items_kind_enum" NOT NULL, "title" character varying NOT NULL, "imageUrl" character varying NOT NULL, "priceAmount" integer NOT NULL, "priceCurrency" character(3) NOT NULL DEFAULT 'USD', "durationMinutes" integer NOT NULL, "rating" numeric(2,1) NOT NULL DEFAULT '0', "studentCount" integer NOT NULL DEFAULT '0', "accent" "public"."catalog_items_accent_enum" NOT NULL, "level" "public"."catalog_items_level_enum" NOT NULL, "description" text NOT NULL, "tags" text array NOT NULL DEFAULT '{}', "categoryId" uuid NOT NULL, "published" boolean NOT NULL DEFAULT true, "position" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_dd1c29828c10a599d894b9b6535" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5981708472164aff2b14e49024" ON "catalog_items"  ("categoryId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f1329c54a596aab7308112d84b" ON "catalog_items"  ("kind", "published", "position") `,
    );
    await queryRunner.query(
      `CREATE TABLE "lessons" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "itemId" uuid NOT NULL, "title" character varying NOT NULL, "durationMinutes" integer NOT NULL, "position" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_9b9a8d455cac672d262d7275730" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f016fee385677e57221b331c72" ON "lessons"  ("itemId", "position") `,
    );
    await queryRunner.query(
      `CREATE TABLE "lesson_progress" ("userId" uuid NOT NULL, "lessonId" uuid NOT NULL, "done" boolean NOT NULL DEFAULT false, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_ad81afae954f3a14766e7bf8106" PRIMARY KEY ("userId", "lessonId"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "favorites" ADD CONSTRAINT "FK_e747534006c6e3c2f09939da60f" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_692a909ee0fa9383e7859f9b406" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "portfolio_projects" ADD CONSTRAINT "FK_703ebea1a7080e1d4d93a173dc6" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "reviews" ADD CONSTRAINT "FK_ba9d8ae7aff927ad649fb9d4197" FOREIGN KEY ("subjectId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "jobs" ADD CONSTRAINT "FK_6ce4483dc65ed9d2e171269d801" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "applications" ADD CONSTRAINT "FK_90ad8bec24861de0180f638b9cc" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "applications" ADD CONSTRAINT "FK_f6ebb8bc5061068e4dd97df3c77" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tasks" ADD CONSTRAINT "FK_166bd96559cb38595d392f75a35" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cvs" ADD CONSTRAINT "FK_4fd87fe6ca0c1701dd320bbf643" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cv_views" ADD CONSTRAINT "FK_e04c8a3b29561bd2141dde7bb55" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "devices" ADD CONSTRAINT "FK_e8a5d59f0ac3040395f159507c6" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "social_accounts" ADD CONSTRAINT "FK_7de933c3670ec71c68aca0afd56" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD CONSTRAINT "FK_610102b60fea1455310ccd299de" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "catalog_items" ADD CONSTRAINT "FK_5981708472164aff2b14e49024c" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ADD CONSTRAINT "FK_5b1515bba0c4dfae1f6c55fb385" FOREIGN KEY ("itemId") REFERENCES "catalog_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_progress" ADD CONSTRAINT "FK_eb4349e70765bb218bb4f833f68" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_progress" ADD CONSTRAINT "FK_df13299d2740b302dd44a368df9" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "lesson_progress" DROP CONSTRAINT "FK_df13299d2740b302dd44a368df9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_progress" DROP CONSTRAINT "FK_eb4349e70765bb218bb4f833f68"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" DROP CONSTRAINT "FK_5b1515bba0c4dfae1f6c55fb385"`,
    );
    await queryRunner.query(
      `ALTER TABLE "catalog_items" DROP CONSTRAINT "FK_5981708472164aff2b14e49024c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_610102b60fea1455310ccd299de"`,
    );
    await queryRunner.query(
      `ALTER TABLE "social_accounts" DROP CONSTRAINT "FK_7de933c3670ec71c68aca0afd56"`,
    );
    await queryRunner.query(
      `ALTER TABLE "devices" DROP CONSTRAINT "FK_e8a5d59f0ac3040395f159507c6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cv_views" DROP CONSTRAINT "FK_e04c8a3b29561bd2141dde7bb55"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cvs" DROP CONSTRAINT "FK_4fd87fe6ca0c1701dd320bbf643"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tasks" DROP CONSTRAINT "FK_166bd96559cb38595d392f75a35"`,
    );
    await queryRunner.query(
      `ALTER TABLE "applications" DROP CONSTRAINT "FK_f6ebb8bc5061068e4dd97df3c77"`,
    );
    await queryRunner.query(
      `ALTER TABLE "applications" DROP CONSTRAINT "FK_90ad8bec24861de0180f638b9cc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "jobs" DROP CONSTRAINT "FK_6ce4483dc65ed9d2e171269d801"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reviews" DROP CONSTRAINT "FK_ba9d8ae7aff927ad649fb9d4197"`,
    );
    await queryRunner.query(
      `ALTER TABLE "portfolio_projects" DROP CONSTRAINT "FK_703ebea1a7080e1d4d93a173dc6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_692a909ee0fa9383e7859f9b406"`,
    );
    await queryRunner.query(
      `ALTER TABLE "favorites" DROP CONSTRAINT "FK_e747534006c6e3c2f09939da60f"`,
    );
    await queryRunner.query(`DROP TABLE "lesson_progress"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f016fee385677e57221b331c72"`,
    );
    await queryRunner.query(`DROP TABLE "lessons"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f1329c54a596aab7308112d84b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_5981708472164aff2b14e49024"`,
    );
    await queryRunner.query(`DROP TABLE "catalog_items"`);
    await queryRunner.query(`DROP TYPE "public"."catalog_items_level_enum"`);
    await queryRunner.query(`DROP TYPE "public"."catalog_items_accent_enum"`);
    await queryRunner.query(`DROP TYPE "public"."catalog_items_kind_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_64f71c8b084bd0bf7de451f1db"`,
    );
    await queryRunner.query(`DROP TABLE "popular_tags"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_420d9f679d41281f282f5bc7d0"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_aa79448dc3e959720ab4c13651"`,
    );
    await queryRunner.query(`DROP TABLE "categories"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_56b91d98f71e3d1b649ed6e9f3"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_40e9a8b923a1b3fb4429a5c624"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c25bc63d248ca90e8dcc1d92d0"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_610102b60fea1455310ccd299d"`,
    );
    await queryRunner.query(`DROP TABLE "refresh_tokens"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7de933c3670ec71c68aca0afd5"`,
    );
    await queryRunner.query(`DROP TABLE "social_accounts"`);
    await queryRunner.query(
      `DROP TYPE "public"."social_accounts_provider_enum"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a27558974b99de015b08b52c13"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e8a5d59f0ac3040395f159507c"`,
    );
    await queryRunner.query(`DROP TABLE "devices"`);
    await queryRunner.query(`DROP TYPE "public"."devices_platform_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_2a1dccabd07ed829f9efee51b3"`,
    );
    await queryRunner.query(`DROP TABLE "cv_views"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_4fd87fe6ca0c1701dd320bbf64"`,
    );
    await queryRunner.query(`DROP TABLE "cvs"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_2a32f641edba1d0f973c19cc94"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_fe0bb3f6520ee0469504521e71"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_97672ac88f789774dd47f7c8be"`,
    );
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_9ada8a92bfcb0579f648bf1539"`,
    );
    await queryRunner.query(`DROP TABLE "tasks"`);
    await queryRunner.query(`DROP TYPE "public"."tasks_accent_enum"`);
    await queryRunner.query(`DROP TYPE "public"."tasks_mode_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_90ad8bec24861de0180f638b9c"`,
    );
    await queryRunner.query(`DROP TABLE "applications"`);
    await queryRunner.query(`DROP TYPE "public"."applications_status_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_61134aefae9a1217783cbc07b9"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_41803e98fece1dd8d35b86cb51"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_6ce4483dc65ed9d2e171269d80"`,
    );
    await queryRunner.query(`DROP TABLE "jobs"`);
    await queryRunner.query(`DROP TYPE "public"."jobs_accent_enum"`);
    await queryRunner.query(`DROP TYPE "public"."jobs_salaryperiod_enum"`);
    await queryRunner.query(`DROP TYPE "public"."jobs_level_enum"`);
    await queryRunner.query(`DROP TYPE "public"."jobs_type_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3dacbb3eb4f095e29372ff8e13"`,
    );
    await queryRunner.query(`DROP TABLE "companies"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_39829cdd18d40184d32a8a4abe"`,
    );
    await queryRunner.query(`DROP TABLE "idempotency_keys"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7e5079593c3f8336b31f0dd3c7"`,
    );
    await queryRunner.query(`DROP TABLE "reviews"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_27ada8f4658fa072b9230de548"`,
    );
    await queryRunner.query(`DROP TABLE "portfolio_projects"`);
    await queryRunner.query(
      `DROP TYPE "public"."portfolio_projects_accent_enum"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_21e65af2f4f242d4c85a92aff4"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_d60c47e715847c8aa792ba6d1e"`,
    );
    await queryRunner.query(`DROP TABLE "notifications"`);
    await queryRunner.query(
      `DROP TYPE "public"."notifications_targetkind_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."notifications_type_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_2ea553bf686f99458a010dc497"`,
    );
    await queryRunner.query(`DROP TABLE "favorites"`);
    await queryRunner.query(`DROP TYPE "public"."favorites_kind_enum"`);
  }
}

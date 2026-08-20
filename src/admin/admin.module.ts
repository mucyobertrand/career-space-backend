import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CatalogItem,
  Category,
  Lesson,
  PopularTag,
} from '../database/entities/catalog.entity';
import { Company, Job } from '../database/entities/job.entity';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CatalogItem,
      Lesson,
      Category,
      PopularTag,
      Job,
      Company,
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}

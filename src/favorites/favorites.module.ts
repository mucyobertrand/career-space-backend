import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogItem } from '../database/entities/catalog.entity';
import { Favorite } from '../database/entities/engagement.entity';
import { Job } from '../database/entities/job.entity';
import { FavoritesController } from './favorites.controller';
import { FavoritesService } from './favorites.service';

@Module({
  imports: [TypeOrmModule.forFeature([Favorite, CatalogItem, Job])],
  controllers: [FavoritesController],
  providers: [FavoritesService],
})
export class FavoritesModule {}

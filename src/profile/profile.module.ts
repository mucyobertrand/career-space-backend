import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  PortfolioProject,
  Review,
} from '../database/entities/engagement.entity';
import { CvView } from '../database/entities/user.entity';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';

@Module({
  imports: [TypeOrmModule.forFeature([PortfolioProject, Review, CvView])],
  controllers: [ProfileController],
  providers: [ProfileService],
})
export class ProfileModule {}

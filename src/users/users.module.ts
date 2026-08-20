import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Cv, User } from '../database/entities/user.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

/**
 * Global so other modules can read profile data without re-importing it.
 */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([User, Cv])],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}

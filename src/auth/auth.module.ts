import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  RefreshToken,
  SocialAccount,
  User,
} from '../database/entities/user.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt.guard';
import { RolesGuard } from './roles.guard';
import { SocialVerifierService } from './social-verifier.service';

/**
 * Registers JwtAuthGuard globally: every route requires an access token unless
 * marked @Public(). Secure by default.
 */
@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([User, RefreshToken, SocialAccount]),
    // Secrets are passed per-sign/verify call so access and refresh can use
    // different keys.
    JwtModule.register({}),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    SocialVerifierService,
    // Order matters: JwtAuthGuard populates request.userId, RolesGuard reads it.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}

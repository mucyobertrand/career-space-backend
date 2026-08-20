import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { serializeUser } from '../users/user.serializer';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { SocialLoginDto } from './dto/social-login.dto';
import { Public } from './public.decorator';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** 3 per hour per IP (INTEGRATION.md §6). */
  @Public()
  @Throttle({ register: { limit: 3, ttl: 3_600_000 } })
  @Post('register')
  async register(@Body() dto: RegisterDto) {
    const { user, ...tokens } = await this.auth.register(dto);
    return { ...tokens, user: serializeUser(user, null) };
  }

  /**
   * 5 per 15 minutes. This is the bucket that matters — it is the one an
   * attacker hammers.
   */
  @Public()
  @Throttle({ login: { limit: 5, ttl: 900_000 } })
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto) {
    const { user, ...tokens } = await this.auth.login(dto);
    return { ...tokens, user: serializeUser(user, null) };
  }

  /** Google and Apple. Same response shape as login. */
  @Public()
  @Throttle({ login: { limit: 5, ttl: 900_000 } })
  @Post('social')
  @HttpCode(200)
  async social(@Body() dto: SocialLoginDto) {
    const { user, ...tokens } = await this.auth.social(dto);
    return { ...tokens, user: serializeUser(user, null) };
  }

  @Public()
  @Throttle({ refresh: { limit: 60, ttl: 3_600_000 } })
  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Body() dto: RefreshDto) {
    await this.auth.logout(dto.refreshToken);
  }
}

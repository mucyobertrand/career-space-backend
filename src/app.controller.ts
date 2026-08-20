import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { Public } from './auth/public.decorator';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('System')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /**
   * Health check (INTEGRATION.md §2). Public — uptime monitoring and the app's
   * "server unreachable" state must work without a session.
   */
  @Public()
  @Get('health')
  health() {
    return {
      status: 'ok',
      version: process.env.npm_package_version ?? '0.0.1',
      time: new Date().toISOString(),
    };
  }

  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}

import { Body, Controller, Delete, Get, HttpCode, Patch } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { UpdateMeDto } from './dto/update-me.dto';
import { serializeUser } from './user.serializer';
import { UsersService } from './users.service';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Me')
@ApiBearerAuth('access-token')
@Controller('me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /** GET /me — Home header, Profile, Settings. */
  @Get()
  async me(@CurrentUser() userId: string) {
    const { user, cv } = await this.users.findWithCv(userId);
    return serializeUser(user, cv);
  }

  /** PATCH /me — name, title and the two Settings toggles. */
  @Patch()
  async update(@CurrentUser() userId: string, @Body() dto: UpdateMeDto) {
    const updated = await this.users.update(userId, dto);
    const { cv } = await this.users.findWithCv(updated.id);
    return serializeUser(updated, cv);
  }

  /** DELETE /me — 202, purge happens out of band. Both stores require this. */
  @Delete()
  @HttpCode(202)
  async remove(@CurrentUser() userId: string) {
    await this.users.softDelete(userId);
    return { status: 'accepted' };
  }
}

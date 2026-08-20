import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { DevicesService } from './devices.service';
import { RegisterDeviceDto } from './dto/register-device.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Devices')
@ApiBearerAuth('access-token')
@Controller('me/devices')
export class DevicesController {
  constructor(private readonly devices: DevicesService) {}

  @Post()
  @HttpCode(201)
  async register(
    @Body() dto: RegisterDeviceDto,
    @CurrentUser() userId: string,
  ) {
    return this.devices.register(userId, dto);
  }

  @Delete(':token')
  @HttpCode(204)
  async remove(@Param('token') token: string, @CurrentUser() userId: string) {
    await this.devices.remove(userId, token);
  }
}

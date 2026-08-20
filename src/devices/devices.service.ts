import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Device } from '../database/entities/user.entity';
import { RegisterDeviceDto } from './dto/register-device.dto';

@Injectable()
export class DevicesService {
  constructor(
    @InjectRepository(Device) private readonly devices: Repository<Device>,
  ) {}

  /**
   * POST /me/devices
   *
   * Expo push tokens rotate, and the same token can move between accounts on a
   * shared device — so this reassigns an existing token rather than failing on
   * the unique constraint.
   */
  async register(userId: string, dto: RegisterDeviceDto) {
    const existing = await this.devices.findOne({
      where: { expoPushToken: dto.expoPushToken },
    });

    if (existing) {
      existing.userId = userId;
      existing.platform = dto.platform;
      existing.appVersion = dto.appVersion;
      existing.lastSeenAt = new Date();
      await this.devices.save(existing);
      return { registered: true };
    }

    await this.devices.save(
      this.devices.create({
        userId,
        expoPushToken: dto.expoPushToken,
        platform: dto.platform,
        appVersion: dto.appVersion,
      }),
    );
    return { registered: true };
  }

  /** Called on logout, and when Expo reports DeviceNotRegistered. */
  async remove(userId: string, token: string) {
    await this.devices.delete({ userId, expoPushToken: token });
  }
}

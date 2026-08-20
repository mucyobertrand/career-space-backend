import { IsEnum, IsString, Matches, MaxLength } from 'class-validator';
import { DevicePlatform } from '../../common/enums';

export class RegisterDeviceDto {
  /** Expo push token, e.g. ExponentPushToken[xxxxxxxx]. */
  @Matches(/^ExponentPushToken\[.+\]$|^ExpoPushToken\[.+\]$/, {
    message: 'expoPushToken must be a valid Expo push token',
  })
  expoPushToken!: string;

  @IsEnum(DevicePlatform)
  platform!: DevicePlatform;

  @IsString()
  @MaxLength(32)
  appVersion!: string;
}

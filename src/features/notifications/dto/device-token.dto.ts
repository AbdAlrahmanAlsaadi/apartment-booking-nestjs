import { ApiProperty } from "@nestjs/swagger";
import { DevicePlatform } from "@prisma/client";
import { IsEnum, IsString, Length } from "class-validator";

export class RegisterDeviceTokenDto {
  @ApiProperty({
    description: "Firebase Cloud Messaging registration token of the device",
    example: "fcm-registration-token-from-the-mobile-app",
  })
  @IsString()
  @Length(10, 4096)
  token!: string;

  @ApiProperty({ enum: DevicePlatform, example: DevicePlatform.android })
  @IsEnum(DevicePlatform)
  platform!: DevicePlatform;
}

export class RemoveDeviceTokenDto {
  @ApiProperty({
    description: "Firebase Cloud Messaging registration token to remove",
    example: "fcm-registration-token-from-the-mobile-app",
  })
  @IsString()
  @Length(10, 4096)
  token!: string;
}

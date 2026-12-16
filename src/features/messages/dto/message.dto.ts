import { IsOptional, IsString, IsUUID, Length } from "class-validator";

export class SendMessageDto {
  @IsUUID()
  receiverId!: string;

  @IsOptional()
  @IsUUID()
  apartmentId?: string;

  @IsString()
  @Length(1, 3000)
  body!: string;
}

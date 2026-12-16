import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  Length,
} from "class-validator";

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @Length(2, 80)
  firstName?: string;

  @IsOptional()
  @IsString()
  @Length(2, 80)
  lastName?: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;
}

export class PreferencesDto {
  @IsOptional()
  @IsIn(["ar", "en"])
  language?: string;

  @IsOptional()
  @IsIn(["light", "dark"])
  theme?: string;
}

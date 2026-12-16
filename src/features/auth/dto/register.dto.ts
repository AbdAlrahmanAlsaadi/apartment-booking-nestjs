import { UserRole } from "@prisma/client";
import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MinLength,
} from "class-validator";

export class RegisterDto {
  @Matches(/^\+?[0-9]{9,15}$/, {
    message: "phone must contain 9 to 15 digits and may start with +",
  })
  phone!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  @Length(2, 80)
  firstName!: string;

  @IsString()
  @Length(2, 80)
  lastName!: string;

  @IsDateString()
  dateOfBirth!: string;

  @IsIn([UserRole.tenant, UserRole.owner])
  role!: typeof UserRole.tenant | typeof UserRole.owner;

  @IsOptional()
  @IsIn(["ar", "en"])
  language?: string;

  @IsOptional()
  @IsIn(["light", "dark"])
  theme?: string;
}

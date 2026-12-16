import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Max,
  Min,
} from "class-validator";

export class CreateApartmentDto {
  @IsString()
  @Length(5, 160)
  title!: string;

  @IsString()
  @Length(10, 3000)
  description!: string;

  @IsString()
  governorate!: string;

  @IsString()
  city!: string;

  @IsString()
  address!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  pricePerNight!: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  rooms!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  bathrooms!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  beds!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  maxGuests!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(10)
  areaSqm!: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  amenities?: string[];

  @IsOptional()
  @IsArray()
  @IsUrl({}, { each: true })
  images?: string[];

  @IsOptional()
  @IsString()
  houseRules?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateApartmentDto {
  @IsOptional() @IsString() @Length(5, 160) title?: string;
  @IsOptional() @IsString() @Length(10, 3000) description?: string;
  @IsOptional() @IsString() governorate?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @Type(() => Number) @IsNumber() latitude?: number;
  @IsOptional() @Type(() => Number) @IsNumber() longitude?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) pricePerNight?: number;
  @IsOptional() @IsString() currency?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) rooms?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) bathrooms?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) beds?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) maxGuests?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(10) areaSqm?: number;
  @IsOptional() @IsArray() @IsString({ each: true }) amenities?: string[];
  @IsOptional() @IsArray() @IsUrl({}, { each: true }) images?: string[];
  @IsOptional() @IsString() houseRules?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

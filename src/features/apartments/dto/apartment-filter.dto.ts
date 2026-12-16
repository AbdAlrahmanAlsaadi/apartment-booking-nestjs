import { Transform, Type } from "class-transformer";
import { IsArray, IsNumber, IsOptional, IsString } from "class-validator";

export class ApartmentFilterDto {
  @IsOptional() @IsString() governorate?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() search?: string;
  @IsOptional() @Type(() => Number) @IsNumber() minPrice?: number;
  @IsOptional() @Type(() => Number) @IsNumber() maxPrice?: number;
  @IsOptional() @Type(() => Number) @IsNumber() rooms?: number;
  @IsOptional() @Type(() => Number) @IsNumber() bathrooms?: number;
  @IsOptional() @Type(() => Number) @IsNumber() guests?: number;
  @IsOptional() @Type(() => Number) @IsNumber() minArea?: number;
  @IsOptional() @Type(() => Number) @IsNumber() minRating?: number;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === "string"
      ? value
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      : value,
  )
  @IsArray()
  @IsString({ each: true })
  amenities?: string[];

  @IsOptional() @IsString() checkIn?: string;
  @IsOptional() @IsString() checkOut?: string;
  @IsOptional() @IsString() sort?: string;
  @IsOptional() @Type(() => Number) @IsNumber() page?: number;
  @IsOptional() @Type(() => Number) @IsNumber() limit?: number;
}

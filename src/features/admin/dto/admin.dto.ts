import { IsOptional, IsString } from "class-validator";

export class RejectUserDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

export type ListUsersQuery = {
  status?: string;
  role?: string;
  search?: string;
  page?: string;
  limit?: string;
};

export type ListBookingsQuery = {
  status?: string;
  search?: string;
  page?: string;
  limit?: string;
};

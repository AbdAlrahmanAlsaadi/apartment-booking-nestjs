import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { UserRole } from "@prisma/client";
import { Response } from "express";
import { Roles } from "../../common/decorators/auth.decorators";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { AdminService } from "./admin.service";
import { RejectUserDto } from "./dto/admin.dto";

@ApiTags("Admin")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.admin)
@Controller("admin")
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get("stats")
  stats() {
    return this.adminService.stats();
  }

  @Get("users")
  listUsers(
    @Query("status") status?: string,
    @Query("role") role?: string,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.adminService.listUsers({ status, role, search, page, limit });
  }

  @Get("bookings")
  listBookings(
    @Query("status") status?: string,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.adminService.listBookings({ status, search, page, limit });
  }

  @Get("users/:id")
  getUser(@Param("id") id: string) {
    return this.adminService.getUser(id);
  }

  @Get("users/:id/identity-image")
  async identityImage(@Param("id") id: string, @Res() response: Response) {
    const path = await this.adminService.identityImagePath(id);
    return response.sendFile(path);
  }

  @Patch("users/:id/approve")
  approve(@Param("id") id: string) {
    return this.adminService.approveUser(id);
  }

  @Patch("users/:id/reject")
  reject(@Param("id") id: string, @Body() dto: RejectUserDto) {
    return this.adminService.rejectUser(id, dto.reason);
  }

  @Delete("users/:id")
  delete(@Param("id") id: string) {
    return this.adminService.deleteUser(id);
  }
}

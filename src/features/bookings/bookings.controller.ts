import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { UserRole } from "@prisma/client";
import {
  AuthenticatedUser,
  CurrentUser,
  Roles,
} from "../../common/decorators/auth.decorators";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { BookingsService } from "./bookings.service";
import {
  BookingDecisionDto,
  CancelBookingDto,
  CreateBookingDto,
  ModifyBookingDto,
} from "./dto/booking.dto";

@ApiTags("Bookings")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("bookings")
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.tenant)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBookingDto,
  ) {
    return this.bookingsService.create(user.id, dto);
  }

  @Get("mine")
  @UseGuards(RolesGuard)
  @Roles(UserRole.tenant)
  listMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query("status") status?: string,
    @Query("period") period?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.bookingsService.listMine(
      user.id,
      status,
      period,
      Number(page || 1),
      Number(limit || 20),
    );
  }

  @Get("owner")
  @UseGuards(RolesGuard)
  @Roles(UserRole.owner)
  listForOwner(
    @CurrentUser() user: AuthenticatedUser,
    @Query("status") status?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.bookingsService.listForOwner(
      user.id,
      status,
      Number(page || 1),
      Number(limit || 20),
    );
  }

  @Get(":id")
  findOne(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.bookingsService.findOneForUser(user.id, user.role, id);
  }

  @Patch(":id/approve")
  @UseGuards(RolesGuard)
  @Roles(UserRole.owner)
  approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: BookingDecisionDto,
  ) {
    return this.bookingsService.decide(user.id, id, true, dto);
  }

  @Patch(":id/reject")
  @UseGuards(RolesGuard)
  @Roles(UserRole.owner)
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: BookingDecisionDto,
  ) {
    return this.bookingsService.decide(user.id, id, false, dto);
  }

  @Patch(":id/modify")
  @UseGuards(RolesGuard)
  @Roles(UserRole.tenant)
  modify(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: ModifyBookingDto,
  ) {
    return this.bookingsService.modify(user.id, id, dto);
  }

  @Patch([":id/modification/approve", ":id/approve-modification"])
  @UseGuards(RolesGuard)
  @Roles(UserRole.owner)
  approveModification(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: BookingDecisionDto,
  ) {
    return this.bookingsService.decideModification(user.id, id, true, dto);
  }

  @Patch([":id/modification/reject", ":id/reject-modification"])
  @UseGuards(RolesGuard)
  @Roles(UserRole.owner)
  rejectModification(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: BookingDecisionDto,
  ) {
    return this.bookingsService.decideModification(user.id, id, false, dto);
  }

  @Patch(":id/cancel")
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: CancelBookingDto,
  ) {
    return this.bookingsService.cancel(user.id, user.role, id, dto);
  }
}

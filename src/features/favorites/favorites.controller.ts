import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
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
import { FavoritesService } from "./favorites.service";

@ApiTags("Favorites")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.tenant)
@Controller("favorites")
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.favoritesService.list(user.id);
  }

  @Post(":apartmentId")
  add(
    @CurrentUser() user: AuthenticatedUser,
    @Param("apartmentId") apartmentId: string,
  ) {
    return this.favoritesService.add(user.id, apartmentId);
  }

  @Delete(":apartmentId")
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param("apartmentId") apartmentId: string,
  ) {
    return this.favoritesService.remove(user.id, apartmentId);
  }
}

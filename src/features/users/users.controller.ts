import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiConsumes, ApiTags } from "@nestjs/swagger";
import { Response } from "express";
import {
  AuthenticatedUser,
  CurrentUser,
} from "../../common/decorators/auth.decorators";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { imageUploadOptions } from "../../common/utils/upload-options";
import { PreferencesDto, UpdateProfileDto } from "./dto/update-user.dto";
import { UsersService } from "./users.service";

@ApiTags("Users")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Patch("me")
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(user.id, dto);
  }

  @Patch("me/preferences")
  updatePreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: PreferencesDto,
  ) {
    return this.usersService.updatePreferences(user.id, dto);
  }

  @Post("me/avatar")
  @ApiConsumes("multipart/form-data")
  @UseInterceptors(FileInterceptor("avatar", imageUploadOptions("avatar")))
  updateAvatar(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.usersService.updateAvatar(user.id, file);
  }

  @Get("me/identity-image")
  async myIdentityImage(
    @CurrentUser() user: AuthenticatedUser,
    @Res() response: Response,
  ) {
    const path = await this.usersService.identityImagePath(user.id);
    return response.sendFile(path);
  }
}

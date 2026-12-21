import {
  Body,
  Controller,
  Get,
  HttpCode,
  Ip,
  Post,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileFieldsInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from "@nestjs/swagger";
import {
  AuthenticatedUser,
  CurrentUser,
} from "../../common/decorators/auth.decorators";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { imageUploadOptions } from "../../common/utils/upload-options";
import { AuthService } from "./auth.service";
import { LoginDto, RefreshDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";

@ApiTags("Auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("register")
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: [
        "phone",
        "password",
        "firstName",
        "lastName",
        "dateOfBirth",
        "role",
        "avatar",
        "identityImage",
      ],
      properties: {
        phone: { type: "string", example: "+963912345678" },
        password: {
          type: "string",
          format: "password",
          example: "Password123!",
        },
        firstName: { type: "string" },
        lastName: { type: "string" },
        dateOfBirth: { type: "string", example: "2000-01-15" },
        role: { type: "string", enum: ["tenant", "owner"] },
        language: { type: "string", enum: ["ar", "en"] },
        theme: { type: "string", enum: ["light", "dark"] },
        avatar: { type: "string", format: "binary" },
        identityImage: { type: "string", format: "binary" },
      },
    },
  })
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: "avatar", maxCount: 1 },
        { name: "identityImage", maxCount: 1 },
      ],
      imageUploadOptions("registration"),
    ),
  )
  register(
    @Body() dto: RegisterDto,
    @UploadedFiles()
    files: {
      avatar?: Express.Multer.File[];
      identityImage?: Express.Multer.File[];
    },
  ) {
    return this.authService.register(dto, files);
  }

  @Post("login")
  @HttpCode(200)
  login(@Body() dto: LoginDto, @Ip() ipAddress: string) {
    return this.authService.login(dto, ipAddress);
  }

  @Post("refresh")
  @HttpCode(200)
  refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post("logout")
  @HttpCode(200)
  logout(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.logout(user.id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get("me")
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.me(user.id);
  }
}

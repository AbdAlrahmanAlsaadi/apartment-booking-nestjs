import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiConsumes, ApiTags } from "@nestjs/swagger";
import { UserRole } from "@prisma/client";
import {
  AuthenticatedUser,
  CurrentUser,
  Roles,
} from "../../common/decorators/auth.decorators";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { imageUploadOptions } from "../../common/utils/upload-options";
import { ApartmentsService } from "./apartments.service";
import { ApartmentFilterDto } from "./dto/apartment-filter.dto";
import { CreateApartmentDto, UpdateApartmentDto } from "./dto/apartment.dto";

@ApiTags("Apartments")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("apartments")
export class ApartmentsController {
  constructor(private readonly apartmentsService: ApartmentsService) {}

  @Get()
  list(@Query() filters: ApartmentFilterDto) {
    return this.apartmentsService.list(filters);
  }

  @Get("mine")
  @UseGuards(RolesGuard)
  @Roles(UserRole.owner)
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.apartmentsService.listMine(user.id);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.apartmentsService.findOne(id);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.owner)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateApartmentDto,
  ) {
    return this.apartmentsService.create(user.id, dto);
  }

  @Patch(":id")
  @UseGuards(RolesGuard)
  @Roles(UserRole.owner)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateApartmentDto,
  ) {
    return this.apartmentsService.update(user.id, id, dto);
  }

  @Delete(":id")
  @UseGuards(RolesGuard)
  @Roles(UserRole.owner)
  remove(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.apartmentsService.remove(user.id, id);
  }

  @Post(":id/images")
  @UseGuards(RolesGuard)
  @Roles(UserRole.owner)
  @ApiConsumes("multipart/form-data")
  @UseInterceptors(
    FilesInterceptor("images", 8, imageUploadOptions("apartment")),
  )
  addImages(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.apartmentsService.addImages(user.id, id, files);
  }
}

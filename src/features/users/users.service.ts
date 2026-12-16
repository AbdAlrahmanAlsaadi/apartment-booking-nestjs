import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { existsSync } from "fs";
import { parseDateOnly } from "../../common/utils/date-utils";
import { sanitizeUser } from "../../common/utils/presenters";
import { PreferencesDto, UpdateProfileDto } from "./dto/update-user.dto";
import { UsersRepository } from "./users.repository";

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.usersRepository.updateProfile(userId, {
      ...(dto.firstName ? { firstName: dto.firstName } : {}),
      ...(dto.lastName ? { lastName: dto.lastName } : {}),
      ...(dto.dateOfBirth
        ? { dateOfBirth: parseDateOnly(dto.dateOfBirth, "dateOfBirth") }
        : {}),
    });
    return sanitizeUser(user);
  }

  async updatePreferences(userId: string, dto: PreferencesDto) {
    const user = await this.usersRepository.updatePreferences(userId, {
      ...(dto.language ? { language: dto.language } : {}),
      ...(dto.theme ? { theme: dto.theme } : {}),
    });
    return {
      language: user.language,
      theme: user.theme,
      direction: user.language === "ar" ? "rtl" : "ltr",
    };
  }

  async updateAvatar(userId: string, file?: Express.Multer.File) {
    if (!file) throw new BadRequestException("Avatar image is required");
    const user = await this.usersRepository.updateAvatarUrl(
      userId,
      `/uploads/avatars/${file.filename}`,
    );
    return sanitizeUser(user);
  }

  async identityImagePath(userId: string): Promise<string> {
    const path = await this.usersRepository.findIdentityImagePath(userId);
    if (!path || !existsSync(path)) {
      throw new NotFoundException("Identity image not found");
    }
    return path;
  }
}

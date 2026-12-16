import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";

/**
 * Database access for the users feature.
 *
 * Exported from UsersModule (which is global) because the app-wide
 * JwtAuthGuard also needs to load the account behind a token; every
 * other feature keeps its own repository instead of reaching in here.
 */
@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findUserById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  updateProfile(userId: string, data: Prisma.UserUpdateInput) {
    return this.prisma.user.update({ where: { id: userId }, data });
  }

  updatePreferences(
    userId: string,
    data: { language?: string; theme?: string },
  ) {
    return this.prisma.user.update({ where: { id: userId }, data });
  }

  updateAvatarUrl(userId: string, avatarUrl: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
    });
  }

  async findIdentityImagePath(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { identityImagePath: true },
    });
    return user?.identityImagePath ?? null;
  }
}

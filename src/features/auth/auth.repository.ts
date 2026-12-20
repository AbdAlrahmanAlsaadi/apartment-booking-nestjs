import { Injectable } from "@nestjs/common";
import { Prisma, UserRole, UserStatus } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";

/** Database access for authentication: account lookup and session state. */
@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAccountByPhone(phone: string) {
    return this.prisma.user.findUnique({ where: { phone } });
  }

  findAccountById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** Approved admins who should be notified about new registrations. */
  findApprovedAdmins() {
    return this.prisma.user.findMany({
      where: {
        role: UserRole.admin,
        status: UserStatus.approved,
        deletedAt: null,
      },
      select: { id: true },
    });
  }

  /** New registrations always start pending admin approval. */
  createPendingAccount(data: Omit<Prisma.UserCreateInput, "status">) {
    return this.prisma.user.create({
      data: { ...data, status: UserStatus.pending },
    });
  }

  saveRefreshTokenHash(userId: string, refreshTokenHash: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash },
    });
  }

  /** Invalidate every issued token for the account (logout). */
  revokeSessions(userId: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 }, refreshTokenHash: null },
    });
  }
}

import { Injectable } from "@nestjs/common";
import { DevicePlatform } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";

/** Database access for in-app notifications and FCM device tokens. */
@Injectable()
export class NotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  createNotification(data: {
    userId: string;
    type: string;
    title: string;
    body: string;
    relatedId: string | null;
  }) {
    return this.prisma.notification.create({ data });
  }

  async listNotifications(
    userId: string,
    pagination: { page: number; limit: number },
    unreadOnly: boolean,
  ) {
    const where = unreadOnly ? { userId, isRead: false } : { userId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return { items, total };
  }

  countUnread(userId: string) {
    return this.prisma.notification.count({
      where: { userId, isRead: false },
    });
  }

  findOwnedNotification(userId: string, id: string) {
    return this.prisma.notification.findFirst({ where: { id, userId } });
  }

  markAsRead(id: string) {
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  /**
   * Registers a device token for a user. Tokens are globally unique:
   * if the same device later signs in as a different user, the token
   * is reassigned to the new user instead of duplicating.
   */
  upsertDeviceToken(userId: string, token: string, platform: DevicePlatform) {
    const now = new Date();
    return this.prisma.deviceToken.upsert({
      where: { token },
      update: { userId, platform, lastSeenAt: now },
      create: { userId, token, platform, lastSeenAt: now },
    });
  }

  /** Removes one of the user's own device tokens. Returns rows deleted. */
  async deleteDeviceToken(userId: string, token: string): Promise<number> {
    const result = await this.prisma.deviceToken.deleteMany({
      where: { userId, token },
    });
    return result.count;
  }

  /** All FCM tokens registered for a user, most recently seen first. */
  async listDeviceTokensForUser(userId: string): Promise<string[]> {
    const rows = await this.prisma.deviceToken.findMany({
      where: { userId },
      orderBy: { lastSeenAt: "desc" },
      select: { token: true },
    });
    return rows.map((row) => row.token);
  }

  /** Deletes dead tokens FCM reported as invalid. Returns rows deleted. */
  async deleteDeviceTokensByValue(tokens: string[]): Promise<number> {
    if (!tokens.length) return 0;
    const result = await this.prisma.deviceToken.deleteMany({
      where: { token: { in: tokens } },
    });
    return result.count;
  }

  markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }
}

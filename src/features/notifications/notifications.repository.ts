import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";

/** Database access for in-app notifications. */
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

  markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }
}

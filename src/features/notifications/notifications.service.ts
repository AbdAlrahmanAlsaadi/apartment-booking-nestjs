import { Injectable, NotFoundException } from "@nestjs/common";
import { normalizePagination, paginate } from "../../common/utils/pagination";
import { NotificationsRepository } from "./notifications.repository";

@Injectable()
export class NotificationsService {
  constructor(
    private readonly notificationsRepository: NotificationsRepository,
  ) {}

  create(
    userId: string,
    type: string,
    title: string,
    body: string,
    relatedId?: string,
  ) {
    return this.notificationsRepository.createNotification({
      userId,
      type,
      title,
      body,
      relatedId: relatedId ?? null,
    });
  }

  async list(
    userId: string,
    page?: number,
    limit?: number,
    unreadOnly = false,
  ) {
    const pagination = normalizePagination(page, limit);
    const { items, total } =
      await this.notificationsRepository.listNotifications(
        userId,
        pagination,
        unreadOnly,
      );
    return paginate(items, total, pagination.page, pagination.limit);
  }

  async unreadCount(userId: string) {
    return {
      unreadCount: await this.notificationsRepository.countUnread(userId),
    };
  }

  async markRead(userId: string, id: string) {
    const notification =
      await this.notificationsRepository.findOwnedNotification(userId, id);
    if (!notification) throw new NotFoundException("Notification not found");
    return this.notificationsRepository.markAsRead(id);
  }

  async markAllRead(userId: string) {
    await this.notificationsRepository.markAllAsRead(userId);
    return { message: "All notifications marked as read" };
  }
}

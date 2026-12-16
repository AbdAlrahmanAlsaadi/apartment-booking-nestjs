import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { normalizePagination, paginate } from "../../common/utils/pagination";
import { DevicePlatform } from "@prisma/client";
import { FirebaseMessagingService } from "./firebase-messaging.service";
import { NotificationsRepository } from "./notifications.repository";

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly notificationsRepository: NotificationsRepository,
    private readonly firebaseMessaging: FirebaseMessagingService,
  ) {}

  /**
   * Persists the in-app notification (the source of truth), then sends
   * a Firebase push to the recipient's registered devices.
   *
   * The push is awaited so delivery/pruning is deterministic, but it is
   * fully error-isolated: FirebaseMessagingService never throws, and
   * this extra guard means even an unexpected push error cannot fail
   * the request that created the notification. When Firebase is not
   * configured the push step is a no-op.
   */
  async create(
    userId: string,
    type: string,
    title: string,
    body: string,
    relatedId?: string,
  ) {
    const notification = await this.notificationsRepository.createNotification({
      userId,
      type,
      title,
      body,
      relatedId: relatedId ?? null,
    });

    try {
      await this.firebaseMessaging.sendPushToUser(
        userId,
        { title, body },
        {
          type,
          notificationId: notification.id,
          relatedId: relatedId ?? "",
        },
      );
    } catch (error) {
      this.logger.error(
        `Push for notification ${notification.id} failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    return notification;
  }

  async registerDeviceToken(
    userId: string,
    token: string,
    platform: DevicePlatform,
  ) {
    const deviceToken = await this.notificationsRepository.upsertDeviceToken(
      userId,
      token,
      platform,
    );
    return {
      id: deviceToken.id,
      platform: deviceToken.platform,
      lastSeenAt: deviceToken.lastSeenAt,
      pushEnabled: this.firebaseMessaging.isEnabled,
      message: "Device token registered",
    };
  }

  async removeDeviceToken(userId: string, token: string) {
    const removed = await this.notificationsRepository.deleteDeviceToken(
      userId,
      token,
    );
    return { message: "Device token removed", removed };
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

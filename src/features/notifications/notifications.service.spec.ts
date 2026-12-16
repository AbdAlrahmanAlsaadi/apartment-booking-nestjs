import { FirebaseMessagingService } from "./firebase-messaging.service";
import { NotificationsRepository } from "./notifications.repository";
import { NotificationsService } from "./notifications.service";

describe("NotificationsService.create", () => {
  const notification = {
    id: "notification-1",
    userId: "user-1",
    type: "booking_created",
    title: "طلب حجز جديد",
    body: "وصل طلب حجز جديد",
    relatedId: "booking-1",
    isRead: false,
    createdAt: new Date(),
  };

  function build(pushImpl: jest.Mock) {
    const repository = {
      createNotification: jest.fn().mockResolvedValue(notification),
    } as unknown as NotificationsRepository;
    const firebase = {
      isEnabled: true,
      sendPushToUser: pushImpl,
    } as unknown as FirebaseMessagingService;
    return new NotificationsService(repository, firebase);
  }

  it("persists the in-app notification and pushes to the recipient", async () => {
    const push = jest.fn().mockResolvedValue({
      skipped: false,
      successCount: 1,
      failureCount: 0,
      prunedCount: 0,
    });
    const service = build(push);

    const result = await service.create(
      "user-1",
      "booking_created",
      "طلب حجز جديد",
      "وصل طلب حجز جديد",
      "booking-1",
    );

    expect(result).toBe(notification);
    expect(push).toHaveBeenCalledWith(
      "user-1",
      { title: "طلب حجز جديد", body: "وصل طلب حجز جديد" },
      {
        type: "booking_created",
        notificationId: "notification-1",
        relatedId: "booking-1",
      },
    );
  });

  it("still succeeds when the push throws", async () => {
    const push = jest.fn().mockRejectedValue(new Error("push exploded"));
    const service = build(push);

    await expect(
      service.create("user-1", "booking_created", "t", "b", "booking-1"),
    ).resolves.toBe(notification);
  });
});

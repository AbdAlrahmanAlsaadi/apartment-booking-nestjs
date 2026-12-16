import { FirebaseConfig } from "../../config/env";
import {
  FirebaseMessagingService,
  MessagingClient,
} from "./firebase-messaging.service";
import { NotificationsRepository } from "./notifications.repository";

const firebaseConfig: FirebaseConfig = {
  projectId: "demo-project",
  clientEmail: "firebase-adminsdk@demo-project.iam.gserviceaccount.com",
  privateKey: "-----BEGIN PRIVATE KEY-----\ndemo\n-----END PRIVATE KEY-----\n",
};

function repositoryMock(tokens: string[]) {
  return {
    listDeviceTokensForUser: jest.fn().mockResolvedValue(tokens),
    deleteDeviceTokensByValue: jest
      .fn()
      .mockImplementation(async (dead: string[]) => dead.length),
  } as unknown as NotificationsRepository & {
    listDeviceTokensForUser: jest.Mock;
    deleteDeviceTokensByValue: jest.Mock;
  };
}

describe("FirebaseMessagingService", () => {
  it("stays disabled and sends nothing without Firebase config", async () => {
    const repository = repositoryMock(["token-1"]);
    const factory = jest.fn();
    const service = new FirebaseMessagingService(repository, null, factory);

    expect(service.isEnabled).toBe(false);
    const result = await service.sendPushToUser(
      "user-1",
      { title: "t", body: "b" },
      { type: "booking_created" },
    );

    expect(result).toEqual({
      skipped: true,
      successCount: 0,
      failureCount: 0,
      prunedCount: 0,
    });
    expect(factory).not.toHaveBeenCalled();
    expect(repository.listDeviceTokensForUser).not.toHaveBeenCalled();
  });

  it("sends a multicast to all user tokens and prunes dead ones", async () => {
    const repository = repositoryMock(["good-token", "dead-token"]);
    const messaging: MessagingClient = {
      sendEachForMulticast: jest.fn().mockResolvedValue({
        responses: [
          { success: true },
          {
            success: false,
            error: {
              code: "messaging/registration-token-not-registered",
              message: "not registered",
            },
          },
        ],
      }),
    };
    const service = new FirebaseMessagingService(
      repository,
      firebaseConfig,
      () => messaging,
    );

    const result = await service.sendPushToUser(
      "user-1",
      { title: "طلب حجز جديد", body: "وصل طلب حجز" },
      { type: "booking_created", notificationId: "n-1", relatedId: "b-1" },
    );

    expect(messaging.sendEachForMulticast).toHaveBeenCalledWith({
      tokens: ["good-token", "dead-token"],
      notification: { title: "طلب حجز جديد", body: "وصل طلب حجز" },
      data: {
        type: "booking_created",
        notificationId: "n-1",
        relatedId: "b-1",
      },
    });
    expect(repository.deleteDeviceTokensByValue).toHaveBeenCalledWith([
      "dead-token",
    ]);
    expect(result).toEqual({
      skipped: false,
      successCount: 1,
      failureCount: 1,
      prunedCount: 1,
    });
  });

  it("does nothing when the user has no registered devices", async () => {
    const repository = repositoryMock([]);
    const factory = jest.fn();
    const service = new FirebaseMessagingService(
      repository,
      firebaseConfig,
      factory,
    );

    const result = await service.sendPushToUser(
      "user-1",
      { title: "t", body: "b" },
      {},
    );

    expect(result.skipped).toBe(false);
    expect(result.successCount).toBe(0);
    expect(factory).not.toHaveBeenCalled();
  });

  it("never throws when FCM itself fails", async () => {
    const repository = repositoryMock(["token-1"]);
    const messaging: MessagingClient = {
      sendEachForMulticast: jest
        .fn()
        .mockRejectedValue(new Error("FCM unavailable")),
    };
    const service = new FirebaseMessagingService(
      repository,
      firebaseConfig,
      () => messaging,
    );

    await expect(
      service.sendPushToUser("user-1", { title: "t", body: "b" }, {}),
    ).resolves.toMatchObject({ skipped: false, failureCount: 1 });
  });
});

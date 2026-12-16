import { Injectable, Logger } from "@nestjs/common";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { FirebaseConfig } from "../../config/env";
import { NotificationsRepository } from "./notifications.repository";

/** Minimal shape of the firebase-admin Messaging client we depend on. */
export interface MessagingClient {
  sendEachForMulticast(message: {
    tokens: string[];
    notification: { title: string; body: string };
    data: Record<string, string>;
  }): Promise<{
    responses: Array<{
      success: boolean;
      error?: { code: string; message: string };
    }>;
  }>;
}

export type MessagingClientFactory = (
  config: FirebaseConfig,
) => MessagingClient;

export interface PushResult {
  /** True when Firebase is not configured and nothing was attempted. */
  skipped: boolean;
  successCount: number;
  failureCount: number;
  /** Tokens FCM reported as dead and that were deleted from the database. */
  prunedCount: number;
}

/** FCM error codes that mean the token will never work again. */
const DEAD_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

const FIREBASE_APP_NAME = "apartment-booking";
/** FCM multicast accepts at most 500 tokens per call. */
const MULTICAST_CHUNK_SIZE = 500;

function createFirebaseMessagingClient(
  config: FirebaseConfig,
): MessagingClient {
  const existing = getApps().find((app) => app.name === FIREBASE_APP_NAME);
  const app =
    existing ??
    initializeApp(
      {
        credential: cert({
          projectId: config.projectId,
          clientEmail: config.clientEmail,
          privateKey: config.privateKey,
        }),
        projectId: config.projectId,
      },
      FIREBASE_APP_NAME,
    );
  return getMessaging(app) as unknown as MessagingClient;
}

/**
 * Sends Firebase Cloud Messaging push notifications.
 *
 * Push is an optional add-on: when the FIREBASE_* environment variables
 * are not set the service stays disabled and in-app notifications keep
 * working exactly as before. Sending never throws — a push failure must
 * not fail the booking/admin/message request that triggered it.
 */
@Injectable()
export class FirebaseMessagingService {
  private readonly logger = new Logger(FirebaseMessagingService.name);
  private messaging: MessagingClient | null = null;

  constructor(
    private readonly notificationsRepository: NotificationsRepository,
    private readonly firebaseConfig: FirebaseConfig | null,
    private readonly messagingFactory: MessagingClientFactory = createFirebaseMessagingClient,
  ) {
    if (!this.firebaseConfig) {
      this.logger.log(
        "Firebase push is disabled (FIREBASE_* env vars not set); " +
          "in-app notifications only.",
      );
    }
  }

  get isEnabled(): boolean {
    return this.firebaseConfig !== null;
  }

  private client(): MessagingClient {
    if (!this.messaging) {
      // Initialized lazily on first send so app startup never depends
      // on Firebase being reachable or correctly credentialed.
      this.messaging = this.messagingFactory(
        this.firebaseConfig as FirebaseConfig,
      );
    }
    return this.messaging;
  }

  async sendPushToUser(
    userId: string,
    notification: { title: string; body: string },
    data: Record<string, string>,
  ): Promise<PushResult> {
    const empty: PushResult = {
      skipped: !this.isEnabled,
      successCount: 0,
      failureCount: 0,
      prunedCount: 0,
    };
    if (!this.isEnabled) return empty;

    try {
      const tokens =
        await this.notificationsRepository.listDeviceTokensForUser(userId);
      if (!tokens.length) return { ...empty, skipped: false };

      const messaging = this.client();
      const deadTokens: string[] = [];
      let successCount = 0;
      let failureCount = 0;

      for (let i = 0; i < tokens.length; i += MULTICAST_CHUNK_SIZE) {
        const chunk = tokens.slice(i, i + MULTICAST_CHUNK_SIZE);
        const result = await messaging.sendEachForMulticast({
          tokens: chunk,
          notification,
          data,
        });
        result.responses.forEach((response, index) => {
          if (response.success) {
            successCount += 1;
          } else {
            failureCount += 1;
            if (response.error && DEAD_TOKEN_CODES.has(response.error.code)) {
              deadTokens.push(chunk[index]);
            }
          }
        });
      }

      let prunedCount = 0;
      if (deadTokens.length) {
        prunedCount =
          await this.notificationsRepository.deleteDeviceTokensByValue(
            deadTokens,
          );
        this.logger.log(
          `Pruned ${prunedCount} dead FCM device token(s) for user ${userId}.`,
        );
      }
      if (failureCount > 0) {
        this.logger.warn(
          `FCM push to user ${userId}: ${successCount} delivered, ` +
            `${failureCount} failed.`,
        );
      }
      return { skipped: false, successCount, failureCount, prunedCount };
    } catch (error) {
      // Push is best-effort: log and swallow so the originating
      // request (booking creation, admin decision, ...) still succeeds.
      this.logger.error(
        `FCM push to user ${userId} failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return { ...empty, skipped: false, failureCount: 1 };
    }
  }
}

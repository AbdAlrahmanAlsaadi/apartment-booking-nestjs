import { Global, Module } from "@nestjs/common";
import { loadAppConfig } from "../../config/env";
import { FirebaseMessagingService } from "./firebase-messaging.service";
import { NotificationsController } from "./notifications.controller";
import { NotificationsRepository } from "./notifications.repository";
import { NotificationsService } from "./notifications.service";

// Global because every feature notifies users about state changes.
@Global()
@Module({
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    NotificationsRepository,
    {
      provide: FirebaseMessagingService,
      inject: [NotificationsRepository],
      useFactory: (repository: NotificationsRepository) =>
        new FirebaseMessagingService(repository, loadAppConfig().firebase),
    },
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}

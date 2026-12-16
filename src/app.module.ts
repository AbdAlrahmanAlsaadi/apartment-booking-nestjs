import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { loadAppConfig } from "./config/env";
import { PrismaModule } from "./database/prisma.module";
import { AdminModule } from "./features/admin/admin.module";
import { ApartmentsModule } from "./features/apartments/apartments.module";
import { AuthModule } from "./features/auth/auth.module";
import { BookingsModule } from "./features/bookings/bookings.module";
import { FavoritesModule } from "./features/favorites/favorites.module";
import { HealthModule } from "./features/health/health.module";
import { MessagesModule } from "./features/messages/messages.module";
import { NotificationsModule } from "./features/notifications/notifications.module";
import { ReviewsModule } from "./features/reviews/reviews.module";
import { UsersModule } from "./features/users/users.module";

@Module({
  imports: [
    PrismaModule,
    JwtModule.register({
      global: true,
      secret: loadAppConfig().jwtSecret,
    }),
    NotificationsModule,
    HealthModule,
    AuthModule,
    UsersModule,
    AdminModule,
    ApartmentsModule,
    BookingsModule,
    ReviewsModule,
    FavoritesModule,
    MessagesModule,
  ],
})
export class AppModule {}

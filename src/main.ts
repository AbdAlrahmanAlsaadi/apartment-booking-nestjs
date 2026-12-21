import "dotenv/config";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import { existsSync, mkdirSync } from "fs";
import { join } from "path";
import { AppModule } from "./app.module";
import { loadAppConfig } from "./config/env";

async function bootstrap() {
  const config = loadAppConfig();
  for (const folder of [
    "public-uploads/avatars",
    "public-uploads/apartments",
    "private-uploads/identity",
  ]) {
    const path = join(process.cwd(), folder);
    if (!existsSync(path)) mkdirSync(path, { recursive: true });
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Render sits behind one proxy hop; trust it so @Ip() returns the
  // real client IP (used by the login rate limiter), not the proxy's.
  app.getHttpAdapter().getInstance().set("trust proxy", 1);
  app.setGlobalPrefix("api/v1");
  app.use(helmet({ contentSecurityPolicy: false }));
  app.enableCors({ origin: config.corsOrigins, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useStaticAssets(join(process.cwd(), "public-uploads"), {
    prefix: "/uploads/",
  });

  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.get(
    "/admin",
    (_req: unknown, res: { sendFile: (path: string) => void }) => {
      res.sendFile(join(process.cwd(), "public", "admin.html"));
    },
  );
  expressApp.get(
    "/",
    (_req: unknown, res: { json: (body: unknown) => void }) => {
      res.json({
        name: "Apartment Booking API",
        version: "2.0.0",
        database: "PostgreSQL + Prisma",
        health: "/api/v1/health",
        documentation: "/api/docs",
        admin: "/admin",
      });
    },
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle("Apartment Booking API")
    .setDescription(
      "NestJS + PostgreSQL + Prisma backend for apartment booking: admin approval, apartments, bookings, reviews, favorites, messages and notifications.",
    )
    .setVersion("2.0.0")
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("api/docs", app, document);

  const port = config.port;
  await app.listen(port);
  console.log(`Apartment Booking API: http://localhost:${port}/api/v1`);
  console.log(`Swagger: http://localhost:${port}/api/docs`);
  console.log(`Admin: http://localhost:${port}/admin`);
}

void bootstrap();

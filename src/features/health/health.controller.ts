import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { HealthRepository } from "./health.repository";

@ApiTags("Health")
@Controller()
export class HealthController {
  constructor(private readonly healthRepository: HealthRepository) {}

  @Get()
  root() {
    return {
      name: "Apartment Booking API",
      version: "2.0.0",
      database: "PostgreSQL + Prisma",
      docs: "/api/docs",
      admin: "/admin",
      health: "/api/v1/health",
    };
  }

  @Get("health")
  async health() {
    await this.healthRepository.pingDatabase();
    return {
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    };
  }
}

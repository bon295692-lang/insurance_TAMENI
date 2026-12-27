import { Controller, Get } from "@nestjs/common";

@Controller("health")
export class HealthController {
  @Get()
  getHealth(): { status: string; service: string; version: string; timestamp: string } {
    return {
      status: "ok",
      service: "insurance-api",
      version: "0.1.0",
      timestamp: new Date().toISOString()
    };
  }
}

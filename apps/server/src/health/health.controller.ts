import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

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


@Controller("public")
export class PublicSettingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("settings")
  async getPublicSettings() {
    let candidate: unknown = ["SA"];
    try {
      const row = await this.prisma.siteSetting.findUnique({ where: { key: "allowedCountries" } });
      candidate = row?.value ?? ["SA"];
    } catch {
      candidate = ["SA"];
    }
    if (typeof candidate === "string") {
      const rawText = candidate;
      try {
        candidate = JSON.parse(rawText);
      } catch {
        candidate = rawText.split(",");
      }
    }
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      const record = candidate as Record<string, unknown>;
      candidate = record.countries ?? record.allowedCountries ?? record.allowed_country_codes ?? [];
    }
    const allowedCountries = Array.isArray(candidate)
      ? candidate
          .map((item) => String(item ?? "").trim().toUpperCase())
          .filter((item) => /^[A-Z]{2,3}$/.test(item))
      : ["SA"];
    return { allowedCountries };
  }
}

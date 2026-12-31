import { BadRequestException, Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { AdminAuthGuard } from "../admin/admin.auth.guard";
import { RequirePermission } from "../admin/admin.permissions";
import { env } from "../config/env";
import { ExternalApiService, upstreamBaseUrl } from "./external-api.service";

@Controller("integration")
@UseGuards(AdminAuthGuard)
export class IntegrationController {
  constructor(private readonly upstream: ExternalApiService) {}

  @Get("status")
  @RequirePermission("leads:read")
  async status() {
    const baseUrl = upstreamBaseUrl();
    if (!baseUrl) {
      return {
        configured: false,
        baseUrl: "",
        apiKeyConfigured: Boolean(env.NXMO_API_KEY?.trim()),
        referer: env.NXMO_API_REFERER,
        userAgent: env.NXMO_API_USER_AGENT,
        result: null
      };
    }
    const result = await this.upstream.get("/api/health");
    return {
      configured: true,
      baseUrl,
      apiKeyConfigured: Boolean(env.NXMO_API_KEY?.trim()),
      referer: env.NXMO_API_REFERER,
      userAgent: env.NXMO_API_USER_AGENT,
      result
    };
  }

  @Post("request")
  @RequirePermission("leads:read")
  async request(
    @Body()
    body: {
      path?: string;
      method?: string;
      body?: unknown;
      headers?: Record<string, string>;
    }
  ) {
    if (!body || typeof body.path !== "string" || !body.path.trim()) {
      throw new BadRequestException({
        code: "INVALID_UPSTREAM_REQUEST",
        message: "path is required"
      });
    }
    const result = await this.upstream.request({
      path: body.path,
      method: body.method,
      body: body.body,
      headers: body.headers
    });
    if (!result.ok && result.status === 400) {
      throw new BadRequestException({
        code: "INVALID_UPSTREAM_REQUEST",
        message: "message" in result ? result.message : "Invalid upstream request"
      });
    }
    return result;
  }
}

import { Body, Controller, Get, Param, Patch, Post, Query, Req, Res, UseGuards } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import {
  AdminLeadUpdateSchema,
  AdminLoginSchema,
  AdminOfferCreateSchema,
  FeatureFlagUpdateSchema,
  PaginationQuerySchema,
  type AdminLeadUpdateInput,
  type AdminLoginInput,
  type AdminOfferCreateInput,
  type FeatureFlagUpdateInput
} from "@insurance/contracts";
import { BadRequestException } from "@nestjs/common";
import { env } from "../config/env";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { AdminAuthGuard, AdminCsrfGuard } from "./admin.auth.guard";
import { RequirePermission } from "./admin.permissions";
import { AdminService } from "./admin.service";

type AdminCookieRequest = FastifyRequest & {
  cookies?: Record<string, string | undefined>;
  adminSession?: { sessionId: string; adminId: string; role: string; csrfHash: string };
  adminUser?: { id: string; username: string; role: string };
};

function paging(cursor?: string, limit?: string) {
  const parsed = PaginationQuerySchema.safeParse({ cursor, limit });
  if (!parsed.success) {
    throw new BadRequestException({ code: "VALIDATION_ERROR", message: "معلمات الصفحة غير صالحة" });
  }
  return parsed.data;
}

@Controller("admin")
export class AdminController {
  constructor(private readonly admins: AdminService) {}

  @Post("auth/login")
  async login(
    @Body(new ZodValidationPipe(AdminLoginSchema)) input: AdminLoginInput,
    @Res({ passthrough: true }) reply: FastifyReply
  ) {
    const result = await this.admins.login(input);
    reply.setCookie(env.ADMIN_SESSION_COOKIE_NAME, result.token, {
      path: "/",
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: env.ADMIN_SESSION_TTL_SECONDS
    });
    return { admin: result.admin, csrfToken: result.csrfToken, expiresAt: result.expiresAt };
  }

  @Post("auth/logout")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  async logout(@Req() request: AdminCookieRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    const token = request.cookies?.[env.ADMIN_SESSION_COOKIE_NAME];
    if (token && request.adminUser) await this.admins.logout(token, request.adminUser.id);
    reply.clearCookie(env.ADMIN_SESSION_COOKIE_NAME, { path: "/" });
    return { ok: true };
  }

  @Get("me")
  @UseGuards(AdminAuthGuard)
  async me(@Req() request: AdminCookieRequest) {
    const csrfToken = await this.admins.rotateCsrf(request.adminSession!.sessionId);
    return { admin: request.adminUser, csrfToken };
  }

  @Get("dashboard")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("dashboard:read")
  dashboard() {
    return this.admins.dashboard();
  }

  @Get("leads")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("leads:read")
  leads(@Query("cursor") cursor?: string, @Query("limit") limit?: string) {
    return this.admins.listLeads(paging(cursor, limit));
  }

  @Get("leads/:id")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("leads:read")
  lead(@Param("id") id: string) {
    return this.admins.getLead(id);
  }

  @Patch("leads/:id")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("leads:write")
  updateLead(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(AdminLeadUpdateSchema)) input: AdminLeadUpdateInput,
    @Req() request: AdminCookieRequest
  ) {
    return this.admins.updateLead(id, input, request.adminUser!.id);
  }

  @Post("leads/:id/offers")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("leads:write")
  addOffer(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(AdminOfferCreateSchema)) input: AdminOfferCreateInput,
    @Req() request: AdminCookieRequest
  ) {
    return this.admins.addOffer(id, input, request.adminUser!.id);
  }

  @Get("feature-flags")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("settings:read")
  featureFlags() {
    return this.admins.listFeatureFlags();
  }

  @Patch("feature-flags/:key")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("settings:write")
  setFeatureFlag(
    @Param("key") key: string,
    @Body(new ZodValidationPipe(FeatureFlagUpdateSchema)) input: FeatureFlagUpdateInput,
    @Req() request: AdminCookieRequest
  ) {
    return this.admins.setFeatureFlag(key, input, request.adminUser!.id);
  }

  @Get("audit")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("audit:read")
  audit(@Query("cursor") cursor?: string, @Query("limit") limit?: string) {
    return this.admins.listAudit(paging(cursor, limit));
  }
}

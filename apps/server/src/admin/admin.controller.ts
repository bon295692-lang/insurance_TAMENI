import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Res, UseGuards } from "@nestjs/common";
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
import { env } from "../config/env";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { AdminAuthGuard, AdminCsrfGuard, csrfTokenForSession, sha256 } from "./admin.auth.guard";
import { RequirePermission } from "./admin.permissions";
import { AdminService } from "./admin.service";

type AdminCookieRequest = FastifyRequest & {
  cookies?: Record<string, string | undefined>;
  adminSession?: { sessionId: string; adminId: string; role: string; csrfHash: string; tokenHash: string };
  adminUser?: { id: string; username: string; role: string };
};

function paging(cursor?: string, limit?: string) {
  const parsed = PaginationQuerySchema.safeParse({ cursor, limit });
  if (!parsed.success) {
    throw new BadRequestException({ code: "VALIDATION_ERROR", message: "معلمات الصفحة غير صالحة" });
  }
  return parsed.data;
}

function clientIpHash(request?: FastifyRequest): string | undefined {
  if (!request) return undefined;
  const forwarded = request.headers?.["x-forwarded-for"];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0];
  const ip = String(first || request.ip || "").trim();
  return ip ? sha256(`admin-login-ip:${ip}`) : undefined;
}

function stringField(value: unknown, field: string, maxLength: number): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") {
    throw new BadRequestException({ code: "VALIDATION_ERROR", message: `${field} غير صالح` });
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new BadRequestException({ code: "VALIDATION_ERROR", message: `${field} طويل جداً` });
  }
  return trimmed;
}

function formDataField(value: unknown): Record<string, unknown> | undefined {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new BadRequestException({ code: "VALIDATION_ERROR", message: "formData يجب أن يكون كائناً" });
  }
  return value as Record<string, unknown>;
}

@Controller("admin")
export class AdminController {
  constructor(private readonly admins: AdminService) {}

  @Post("auth/login")
  async login(
    @Body(new ZodValidationPipe(AdminLoginSchema)) input: AdminLoginInput,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Req() request?: AdminCookieRequest
  ) {
    const result = await this.admins.login(input, { ipHash: clientIpHash(request) });
    const cookieOptions = {
      path: "/",
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "strict" as const
    };
    reply.setCookie(env.ADMIN_SESSION_COOKIE_NAME, result.token, {
      ...cookieOptions,
      maxAge: env.ADMIN_SESSION_TTL_SECONDS
    });
    return { token: result.token, admin: result.admin, csrfToken: result.csrfToken, expiresAt: result.expiresAt };
  }

  @Post("auth/logout")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  async logout(@Req() request: AdminCookieRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    const authorization = request.headers?.authorization;
    const bearer =
      typeof authorization === "string" && /^Bearer\s+/i.test(authorization)
        ? authorization.replace(/^Bearer\s+/i, "").trim()
        : undefined;
    const token = request.cookies?.[env.ADMIN_SESSION_COOKIE_NAME] || bearer;
    if (token && request.adminUser) await this.admins.logout(token, request.adminUser.id);
    reply.clearCookie(env.ADMIN_SESSION_COOKIE_NAME, {
      path: "/",
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "strict"
    });
    return { ok: true };
  }

  @Get("me")
  @UseGuards(AdminAuthGuard)
  me(@Req() request: AdminCookieRequest) {
    const session = request.adminSession!;
    const csrfToken = csrfTokenForSession(session.sessionId, session.tokenHash);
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

  @Get("visitors")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("visitors:read")
  visitors(@Query("limit") limit?: string, @Query("query") query?: string) {
    return this.admins.listVisitors({ limit, query });
  }

  @Get("archived-visitors")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("visitors:read")
  archivedVisitors(@Query("query") query?: string) {
    return this.admins.listArchivedVisitors(query);
  }

  @Patch("visitors/:id")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("visitors:write")
  updateVisitor(
    @Param("id") id: string,
    @Body() body: { action?: string },
    @Req() request: AdminCookieRequest
  ) {
    return this.admins.updateVisitor(id, String(body?.action ?? ""), request.adminUser!.id);
  }

  @Get("forms")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("leads:read")
  forms(@Query("limit") limit?: string, @Query("visitorId") visitorId?: string, @Query("query") query?: string) {
    return this.admins.listForms({ limit, visitorId, query } as { limit?: string; visitorId?: string; query?: string });
  }

  @Get("forms/:id")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("leads:read")
  form(@Param("id") id: string) {
    return this.admins.getFormSubmission(id);
  }

  @Get("search-forms")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("leads:read")
  searchForms(@Query("q") query?: string, @Query("limit") limit?: string) {
    const parsed = Number.parseInt(String(limit ?? "40"), 10);
    const take = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), 100) : 40;
    return this.admins.searchFormSubmissions(String(query ?? ""), take);
  }

  @Post("forms")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("leads:write")
  createForm(@Body() body: Record<string, unknown>, @Req() request: AdminCookieRequest) {
    const visitorId = stringField(body?.visitorId, "visitorId", 100);
    const formType = stringField(body?.formType, "formType", 100);
    if (!visitorId || !formType) {
      throw new BadRequestException({ code: "VALIDATION_ERROR", message: "visitorId و formType مطلوبان" });
    }
    const data = formDataField(body?.formData);
    if (!data) throw new BadRequestException({ code: "VALIDATION_ERROR", message: "formData مطلوب" });
    return this.admins.createFormSubmission(
      {
        visitorId,
        formType,
        step: stringField(body?.step, "step", 200),
        formData: data,
        event: stringField(body?.event, "event", 200),
        clientFormId: stringField(body?.clientFormId, "clientFormId", 100),
        clientUuid: stringField(body?.clientUuid, "clientUuid", 100),
        source: stringField(body?.source, "source", 50)
      },
      request.adminUser!.id
    );
  }

  @Patch("forms/:id")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("leads:write")
  updateForm(
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @Req() request: AdminCookieRequest
  ) {
    return this.admins.updateFormSubmission(
      id,
      {
        formType: stringField(body?.formType, "formType", 100),
        step: stringField(body?.step, "step", 200),
        formData: formDataField(body?.formData),
        event: stringField(body?.event, "event", 200),
        status: stringField(body?.status, "status", 50)
      },
      request.adminUser!.id
    );
  }

  @Delete("forms/:id")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("leads:write")
  deleteForm(@Param("id") id: string, @Req() request: AdminCookieRequest) {
    return this.admins.deleteFormSubmission(id, request.adminUser!.id);
  }

  @Get("chat/threads")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("chat:read")
  chatThreads() {
    return this.admins.listChatThreads();
  }

  @Post("chat/threads/:id/messages")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("chat:write")
  sendChatMessage(
    @Param("id") id: string,
    @Body() body: { body?: string },
    @Req() request: AdminCookieRequest
  ) {
    return this.admins.sendChatMessage(id, String(body?.body ?? ""), request.adminUser!.id);
  }

  @Patch("chat/threads/:id")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("chat:write")
  updateChatThread(@Param("id") id: string, @Body() body: { action?: string }) {
    return this.admins.updateChatThread(id, String(body?.action ?? ""));
  }

  @Get("cards")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("payments:read")
  cards() {
    return this.admins.listCards();
  }

  @Get("settings/:key")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("settings:read")
  getSetting(@Param("key") key: string) {
    return this.admins.getSiteSetting(key);
  }

  @Patch("settings/:key")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("settings:write")
  setSetting(
    @Param("key") key: string,
    @Body() body: { value?: unknown },
    @Req() request: AdminCookieRequest
  ) {
    if (!body || !Object.prototype.hasOwnProperty.call(body, "value")) {
      throw new BadRequestException({ code: "VALIDATION_ERROR", message: "value مطلوب" });
    }
    return this.admins.setSiteSetting(key, body?.value, request.adminUser!.id);
  }

  @Get("admins")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("admins:manage")
  adminsList() {
    return this.admins.listAdminAccounts();
  }

  @Post("admins")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("admins:manage")
  createAdmin(
    @Body() body: { username?: string; password?: string; role?: string },
    @Req() request: AdminCookieRequest
  ) {
    return this.admins.createAdminAccount(
      { username: String(body?.username ?? ""), password: String(body?.password ?? ""), role: String(body?.role ?? "") },
      request.adminUser!.id
    );
  }

  @Post("admins/:id/delete")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("admins:manage")
  deleteAdmin(@Param("id") id: string, @Req() request: AdminCookieRequest) {
    return this.admins.deleteAdminAccount(id, request.adminUser!.id);
  }

  @Get("admin-sessions")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("admins:manage")
  adminSessions() {
    return this.admins.listAdminSessions();
  }

  @Post("change-password")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("admins:manage")
  changePassword(
    @Body() body: { currentPassword?: string; newPassword?: string },
    @Req() request: AdminCookieRequest
  ) {
    return this.admins.changeAdminPassword(
      request.adminUser!.id,
      String(body?.currentPassword ?? ""),
      String(body?.newPassword ?? ""),
      request.adminSession?.sessionId
    );
  }

  @Delete("admin-sessions/:id")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("admins:manage")
  revokeAdminSession(@Param("id") id: string, @Req() request: AdminCookieRequest) {
    return this.admins.revokeAdminSession(id, request.adminUser!.id);
  }

  @Post("admin-sessions/:id/revoke")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("admins:manage")
  revokeAdminSessionLegacy(@Param("id") id: string, @Req() request: AdminCookieRequest) {
    return this.admins.revokeAdminSession(id, request.adminUser!.id);
  }

  @Get("export")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("settings:read")
  exportTable(@Query("table") table?: string) {
    return this.admins.exportTable(String(table ?? ""));
  }

  @Post("import")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("settings:write")
  importTable(
    @Body() body: { table?: string; csv?: string; replaceAll?: boolean },
    @Req() request: AdminCookieRequest
  ) {
    return this.admins.importTable(
      String(body?.table ?? ""),
      String(body?.csv ?? ""),
      request.adminUser!.id,
      body?.replaceAll === true
    );
  }
}

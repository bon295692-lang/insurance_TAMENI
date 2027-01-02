import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config/env";
import { AdminAuthGuard, AdminCsrfGuard, csrfTokenForSession, sha256 } from "./admin.auth.guard";
import { RequirePermission } from "./admin.permissions";
import { AdminService } from "./admin.service";

type CompatRequest = FastifyRequest & {
  cookies?: Record<string, string | undefined>;
  adminAuthMethod?: "cookie" | "bearer";
  adminSession?: { sessionId: string; adminId: string; role: string; csrfHash: string; tokenHash: string };
  adminUser?: { id: string; username: string; role: string };
};

function compatRole(role: string): string {
  if (role === "SUPERADMIN") return "superadmin";
  if (role === "OPS_MANAGER") return "moderator";
  if (role === "SUPPORT") return "moderator";
  if (role === "AUDITOR") return "moderator";
  return "viewer";
}

function compatRoleInput(value: unknown): string {
  const role = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (role === "superadmin" || role === "admin" || role === "manager") return "SUPERADMIN";
  if (role === "viewer" || role === "readonly") return "VIEWER";
  if (role === "auditor") return "AUDITOR";
  if (role === "support") return "SUPPORT";
  return "OPS_MANAGER";
}

function ipHashFor(request: FastifyRequest): string | undefined {
  const forwarded = request.headers?.["x-forwarded-for"];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0];
  const ip = String(first || request.ip || "").trim();
  return ip ? sha256(`admin-login-ip:${ip}`) : undefined;
}

function requestToken(request: CompatRequest): string | undefined {
  const cookie = request.cookies?.[env.ADMIN_SESSION_COOKIE_NAME];
  if (cookie) return cookie;
  const header = request.headers?.authorization;
  if (typeof header === "string" && /^Bearer\s+/i.test(header)) {
    return header.replace(/^Bearer\s+/i, "").trim();
  }
  return undefined;
}

function mapSubmission(row: Awaited<ReturnType<AdminService["listForms"]>>[number]) {
  const createdAt =
    typeof row.createdAt === "string" ? row.createdAt : new Date(row.createdAt).toISOString();
  const updatedAtRaw = "updatedAt" in row ? row.updatedAt : undefined;
  const updatedAt = typeof updatedAtRaw === "string" && updatedAtRaw ? updatedAtRaw : createdAt;
  const timestampRaw = "timestamp" in row ? row.timestamp : undefined;
  const timestamp = typeof timestampRaw === "string" && timestampRaw ? timestampRaw : createdAt;
  return {
    id: row.id,
    visitorId: row.visitorId,
    userId: row.visitorId,
    uuid: row.clientUuid ?? row.visitorId,
    formType: row.formType,
    formData: row.formData,
    step: row.step,
    title: row.title,
    status: row.status,
    source: row.source,
    event: row.event,
    clientFormId: row.clientFormId,
    clientUuid: row.clientUuid,
    clientCuid: row.clientUuid,
    createdAt,
    updatedAt,
    timestamp,
    submittedAt: row.submittedAt ?? null
  };
}

/**
 * Reference-compatible `/api/admin/*` aliases for the decompiled admin bundle.
 *
 * The primary admin UI uses the versioned `/api/v1/admin/*` contract. These
 * aliases expose the exact reference paths, including the full reference card
 * export contract consumed by `/admin/cards-print`.
 */
@Controller("api/admin")
export class AdminCompatController {
  constructor(private readonly admins: AdminService) {}

  @Post("login")
  async login(@Body() body: Record<string, unknown>, @Req() request: CompatRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    const username = String(body?.username ?? "").trim();
    const password = String(body?.password ?? "");
    const totpCode = String(body?.totpCode ?? body?.totp ?? "").trim();
    if (username.length < 3 || password.length < 6) {
      throw new UnauthorizedException({ code: "ADMIN_LOGIN_FAILED", message: "بيانات الدخول أو رمز التحقق غير صحيحة" });
    }
    const result = await this.admins.login(
      { username, password, totpCode } as { username: string; password: string; totpCode: string },
      { ipHash: ipHashFor(request), skipTotp: true }
    );
    reply.setCookie(env.ADMIN_SESSION_COOKIE_NAME, result.token, {
      path: "/",
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: env.ADMIN_SESSION_TTL_SECONDS
    });
    return {
      token: result.token,
      username: result.admin.username,
      role: compatRole(result.admin.role),
      admin: result.admin,
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt
    };
  }

  @Post("logout")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  async logout(@Req() request: CompatRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    const token = requestToken(request);
    if (token && request.adminUser) await this.admins.logout(token, request.adminUser.id);
    reply.clearCookie(env.ADMIN_SESSION_COOKIE_NAME, {
      path: "/",
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "strict"
    });
    return { ok: true };
  }

  @Get("verify-session")
  @UseGuards(AdminAuthGuard)
  verifySession(@Req() request: CompatRequest) {
    const session = request.adminSession!;
    return {
      valid: true,
      username: request.adminUser?.username,
      role: compatRole(request.adminUser?.role ?? "VIEWER"),
      rawRole: request.adminUser?.role,
      admin: request.adminUser,
      csrfToken: csrfTokenForSession(session.sessionId, session.tokenHash)
    };
  }

  @Get("form-submissions")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("leads:read")
  async formSubmissions(
    @Query("userId") userId?: string,
    @Query("uuid") uuid?: string,
    @Query("limit") limit?: string
  ) {
    const parsed = Number.parseInt(String(limit ?? "200"), 10);
    const take = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), 200) : 200;
    const filter = String(uuid || userId || "").trim();
    const rows = await this.admins.listForms({ limit: String(take), query: filter });
    const wanted = new Set([userId, uuid].filter(Boolean).map(String));
    const filtered = wanted.size
      ? rows.filter(
          (row) =>
            wanted.has(row.visitorId) ||
            wanted.has(row.uuid) ||
            (row.clientUuid ? wanted.has(row.clientUuid) : false)
        )
      : rows;
    return { submissions: filtered.map(mapSubmission) };
  }

  @Get("search-forms")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("leads:read")
  async searchForms(@Query("q") query?: string, @Query("limit") limit?: string) {
    const parsed = Number.parseInt(String(limit ?? "40"), 10);
    const take = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), 100) : 40;
    const result = await this.admins.searchFormSubmissions(String(query ?? ""), take);
    return { results: result.results.map(mapSubmission) };
  }

  @Get("admins")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("admins:manage")
  async adminsList() {
    const result = await this.admins.listAdminAccounts();
    return {
      admins: result.admins.map((row) => ({
        ...row,
        role: compatRole(row.role)
      }))
    };
  }

  @Post("admins")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("admins:manage")
  createAdmin(@Body() body: Record<string, unknown>, @Req() request: CompatRequest) {
    return this.admins.createAdminAccount(
      {
        username: String(body?.username ?? ""),
        password: String(body?.password ?? ""),
        role: compatRoleInput(body?.role)
      },
      request.adminUser!.id
    );
  }

  @Delete("admins/:username")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("admins:manage")
  deleteAdmin(@Param("username") username: string, @Req() request: CompatRequest) {
    return this.admins.deleteAdminByUsername(username, request.adminUser!.id);
  }

  @Get("sessions")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("admins:manage")
  async sessions() {
    const result = await this.admins.listAdminSessions();
    const sessions = result.sessions.map((session) => ({
      ...session,
      id: session.id,
      username: session.admin?.username,
      role: compatRole(session.admin?.role ?? "VIEWER"),
      online: false,
      lastSeenAt: session.createdAt,
      connectedAt: session.createdAt
    }));
    return { sessions, live: sessions };
  }

  @Delete("sessions/:id")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("admins:manage")
  revokeSession(@Param("id") id: string, @Req() request: CompatRequest) {
    return this.admins.revokeAdminSession(id, request.adminUser!.id);
  }

  @Post("change-password")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  async changePassword(
    @Body() body: Record<string, unknown>,
    @Req() request: CompatRequest,
    @Res({ passthrough: true }) reply: FastifyReply
  ) {
    const oldPassword = String(body?.oldPassword ?? body?.currentPassword ?? "");
    const newPassword = String(body?.newPassword ?? "");
    try {
      await this.admins.changeAdminPassword(
        request.adminUser!.id,
        oldPassword,
        newPassword,
        request.adminSession?.sessionId
      );
      return { success: true };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        reply.status(401).send({ success: false, error: "invalid_old_password", message: "كلمة المرور الحالية غير صحيحة" });
        return;
      }
      throw error;
    }
  }

  @Get("export-cards")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("payments:read")
  async exportCards() {
    const result = await this.admins.listCards();
    return { cards: result.items };
  }

  @Get("export-data-csv")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("settings:read")
  async exportCsv(@Query("table") table: string | undefined, @Res() reply: FastifyReply) {
    const result = await this.admins.exportTable(String(table ?? ""));
    reply
      .header("content-type", "text/csv; charset=utf-8")
      .header("content-disposition", `attachment; filename="${result.filename}"`)
      .send(result.content);
  }

  @Post("import-data-csv")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("settings:write")
  async importCsv(
    @Query("table") table: string | undefined,
    @Body() body: Record<string, unknown>,
    @Req() request: CompatRequest
  ) {
    const csv = typeof body?.csv === "string" ? body.csv : "";
    if (!csv.trim()) throw new BadRequestException({ code: "CSV_EMPTY", message: "محتوى CSV مطلوب" });
    const replaceAll = body?.replaceAll === true || body?.replaceAll === "true";
    const result = await this.admins.importTable(String(table ?? ""), csv, request.adminUser!.id, replaceAll);
    return { success: true, imported: result.imported, table: result.table, replaceAll };
  }

  @Get("settings/:key")
  @UseGuards(AdminAuthGuard)
  @RequirePermission("settings:read")
  getSetting(@Param("key") key: string) {
    return this.admins.getSiteSetting(key);
  }

  @Post("settings/:key")
  @UseGuards(AdminAuthGuard, AdminCsrfGuard)
  @RequirePermission("settings:write")
  setSetting(@Param("key") key: string, @Body() body: Record<string, unknown>, @Req() request: CompatRequest) {
    return this.admins.setSiteSetting(key, body?.value, request.adminUser!.id);
  }
}

import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { FastifyRequest } from "fastify";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { PERMISSION_KEY, PERMISSIONS, type AdminPermission } from "./admin.permissions";
import type { AdminRole } from "@prisma/client";

type AdminRequest = FastifyRequest & {
  cookies?: Record<string, string | undefined>;
  adminAuthMethod?: "cookie" | "bearer";
  adminSession?: {
    sessionId: string;
    adminId: string;
    role: AdminRole;
    csrfHash: string;
    tokenHash: string;
  };
  adminUser?: { id: string; username: string; role: AdminRole };
};

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Derive the CSRF token from the server-side session credential material.
 *
 * This keeps GET /admin/me read-only (no database write/rotation) while still
 * giving every session a stable, unpredictable token that cannot be recovered
 * from the hashed session fields alone.
 */
export function csrfTokenForSession(sessionId: string, tokenHash: string): string {
  return createHmac("sha256", env.CSRF_SECRET).update(`admin-csrf:${sessionId}:${tokenHash}`).digest("hex");
}

function equalHash(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    const cookieToken = request.cookies?.[env.ADMIN_SESSION_COOKIE_NAME];
    const authorization = request.headers?.authorization;
    const bearerToken =
      typeof authorization === "string" && /^Bearer\s+/i.test(authorization)
        ? authorization.replace(/^Bearer\s+/i, "").trim()
        : undefined;
    const token = cookieToken || bearerToken;
    if (!token) throw new UnauthorizedException({ code: "ADMIN_SESSION_REQUIRED", message: "جلسة المشرف مطلوبة" });
    request.adminAuthMethod = cookieToken ? "cookie" : "bearer";

    const session = await this.prisma.adminSession.findUnique({
      where: { tokenHash: sha256(token) },
      include: { admin: true }
    });

    if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now() || session.admin.disabledAt) {
      throw new UnauthorizedException({ code: "ADMIN_SESSION_INVALID", message: "جلسة المشرف غير صالحة" });
    }

    const permission = this.reflector.getAllAndOverride<AdminPermission | undefined>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass()
    ]);

    if (permission && !PERMISSIONS[session.admin.role].includes(permission)) {
      throw new ForbiddenException({ code: "ADMIN_PERMISSION_DENIED", message: "لا تملك صلاحية تنفيذ هذا الإجراء" });
    }

    request.adminSession = {
      sessionId: session.id,
      adminId: session.adminId,
      role: session.admin.role,
      csrfHash: session.csrfHash,
      tokenHash: session.tokenHash
    };
    request.adminUser = {
      id: session.admin.id,
      username: session.admin.username,
      role: session.admin.role
    };
    return true;
  }
}

@Injectable()
export class AdminCsrfGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    // Bearer credentials are explicit request headers (not ambient cookies),
    // so CSRF does not apply to token-authenticated compatibility clients.
    if (request.adminAuthMethod === "bearer") return true;
    const header = request.headers["x-csrf-token"];
    if (!request.adminSession || typeof header !== "string") {
      throw new ForbiddenException({ code: "ADMIN_CSRF_INVALID", message: "رمز CSRF غير صالح" });
    }
    const presentedHash = sha256(header);
    const matchesStoredToken = equalHash(presentedHash, request.adminSession.csrfHash);
    // Existing sessions created before deterministic CSRF tokens still carry a
    // stored random hash. Accept them for backwards compatibility; /admin/me
    // returns the stable derived token for subsequent requests.
    const derivedToken = csrfTokenForSession(request.adminSession.sessionId, request.adminSession.tokenHash);
    const matchesDerivedToken = equalHash(presentedHash, sha256(derivedToken));
    if (!matchesStoredToken && !matchesDerivedToken) {
      throw new ForbiddenException({ code: "ADMIN_CSRF_INVALID", message: "رمز CSRF غير صالح" });
    }
    return true;
  }
}

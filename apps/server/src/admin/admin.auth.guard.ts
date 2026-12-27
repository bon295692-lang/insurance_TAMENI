import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { FastifyRequest } from "fastify";
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { PERMISSION_KEY, PERMISSIONS, type AdminPermission } from "./admin.permissions";
import type { AdminRole } from "@prisma/client";

type AdminRequest = FastifyRequest & {
  cookies?: Record<string, string | undefined>;
  adminSession?: {
    sessionId: string;
    adminId: string;
    role: AdminRole;
    csrfHash: string;
  };
  adminUser?: { id: string; username: string; role: AdminRole };
};

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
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
    const token = request.cookies?.[env.ADMIN_SESSION_COOKIE_NAME];
    if (!token) throw new UnauthorizedException({ code: "ADMIN_SESSION_REQUIRED", message: "جلسة المشرف مطلوبة" });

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
      csrfHash: session.csrfHash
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
    const header = request.headers["x-csrf-token"];
    if (!request.adminSession || typeof header !== "string" || !equalHash(sha256(header), request.adminSession.csrfHash)) {
      throw new ForbiddenException({ code: "ADMIN_CSRF_INVALID", message: "رمز CSRF غير صالح" });
    }
    return true;
  }
}

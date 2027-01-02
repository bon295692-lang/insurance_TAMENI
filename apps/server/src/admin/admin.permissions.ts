import { AdminRole } from "@prisma/client";
import { SetMetadata } from "@nestjs/common";

export type AdminPermission =
  | "dashboard:read"
  | "leads:read"
  | "leads:write"
  | "audit:read"
  | "settings:read"
  | "settings:write"
  | "admins:manage"
  | "visitors:read"
  | "visitors:write"
  | "chat:read"
  | "chat:write"
  | "payments:read"
  | "payments:write";

export const PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  SUPERADMIN: [
    "dashboard:read",
    "leads:read",
    "leads:write",
    "audit:read",
    "settings:read",
    "settings:write",
    "admins:manage",
    "visitors:read",
    "visitors:write",
    "chat:read",
    "chat:write",
    "payments:read",
    "payments:write"
  ],
  OPS_MANAGER: [
    "dashboard:read",
    "leads:read",
    "leads:write",
    "audit:read",
    "settings:read",
    "settings:write",
    "visitors:read",
    "visitors:write",
    "chat:read",
    "chat:write",
    "payments:read",
    "payments:write"
  ],
  SUPPORT: ["dashboard:read", "leads:read", "leads:write", "visitors:read", "visitors:write", "chat:read", "chat:write"],
  AUDITOR: ["dashboard:read", "leads:read", "audit:read", "settings:read", "visitors:read", "payments:read"],
  VIEWER: ["dashboard:read", "leads:read", "visitors:read"]
};

export const PERMISSION_KEY = "admin_permission";
export const RequirePermission = (permission: AdminPermission) => SetMetadata(PERMISSION_KEY, permission);

export function hasAdminPermission(role: string, permission: AdminPermission): boolean {
  const permissions = PERMISSIONS[role as AdminRole];
  return Array.isArray(permissions) && permissions.includes(permission);
}

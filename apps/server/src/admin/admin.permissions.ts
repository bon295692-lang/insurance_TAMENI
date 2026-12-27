import { AdminRole } from "@prisma/client";
import { SetMetadata } from "@nestjs/common";

export type AdminPermission =
  | "dashboard:read"
  | "leads:read"
  | "leads:write"
  | "audit:read"
  | "settings:read"
  | "settings:write"
  | "admins:manage";

export const PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  SUPERADMIN: ["dashboard:read", "leads:read", "leads:write", "audit:read", "settings:read", "settings:write", "admins:manage"],
  OPS_MANAGER: ["dashboard:read", "leads:read", "leads:write", "audit:read", "settings:read"],
  SUPPORT: ["dashboard:read", "leads:read", "leads:write"],
  AUDITOR: ["dashboard:read", "leads:read", "audit:read", "settings:read"],
  VIEWER: ["dashboard:read", "leads:read"]
};

export const PERMISSION_KEY = "admin_permission";
export const RequirePermission = (permission: AdminPermission) => SetMetadata(PERMISSION_KEY, permission);

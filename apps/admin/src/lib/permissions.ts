/**
 * Client-side mirror of the server RBAC matrix.
 *
 * This is presentation/navigation guidance only: the NestJS AdminAuthGuard
 * remains authoritative for every request and still rejects forbidden calls.
 */
export const ADMIN_PERMISSIONS = [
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
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export const ADMIN_ROLES = ["SUPERADMIN", "OPS_MANAGER", "SUPPORT", "AUDITOR", "VIEWER"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ROLE_PERMISSIONS: Record<AdminRole, readonly AdminPermission[]> = {
  SUPERADMIN: [...ADMIN_PERMISSIONS],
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

export const ROLE_LABELS: Record<AdminRole, string> = {
  SUPERADMIN: "مدير رئيسي",
  OPS_MANAGER: "مدير عمليات",
  SUPPORT: "دعم فني",
  AUDITOR: "مدقق",
  VIEWER: "قارئ"
};

export const ROLE_LABELS_EN: Record<AdminRole, string> = {
  SUPERADMIN: "Superadmin",
  OPS_MANAGER: "Operations manager",
  SUPPORT: "Support",
  AUDITOR: "Auditor",
  VIEWER: "Viewer"
};

export function isAdminRole(value: string | null | undefined): value is AdminRole {
  return Boolean(value) && (ADMIN_ROLES as readonly string[]).includes(String(value));
}

export function permissionsFor(role: string | null | undefined): readonly AdminPermission[] {
  return isAdminRole(role) ? ROLE_PERMISSIONS[role] : [];
}

export function hasPermission(role: string | null | undefined, permission: AdminPermission): boolean {
  return permissionsFor(role).includes(permission);
}

export type PermissionCheck = (permission: AdminPermission) => boolean;

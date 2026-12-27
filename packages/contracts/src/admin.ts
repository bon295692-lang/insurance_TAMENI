import { z } from "zod";
import { IsoDateTimeSchema, UuidSchema } from "./primitives.js";

export const AdminRoleSchema = z.enum(["SUPERADMIN", "OPS_MANAGER", "SUPPORT", "AUDITOR", "VIEWER"]);
export type AdminRole = z.infer<typeof AdminRoleSchema>;

export const AdminLoginSchema = z.object({
  username: z.string().trim().min(3).max(64),
  password: z.string().min(8).max(200),
  totpCode: z.string().regex(/^\d{6}$/, "رمز التحقق يجب أن يكون 6 أرقام")
});

export const AdminProfileSchema = z.object({
  id: UuidSchema,
  username: z.string(),
  role: AdminRoleSchema
});

export const AdminLoginResponseSchema = z.object({
  admin: AdminProfileSchema,
  csrfToken: z.string().min(16),
  expiresAt: IsoDateTimeSchema
});

export const AdminLeadStatusSchema = z.enum(["NEW", "REVIEWING", "QUOTED", "CONVERTED", "LOST"]);
export type AdminLeadStatus = z.infer<typeof AdminLeadStatusSchema>;

export const AdminLeadUpdateSchema = z.object({
  status: AdminLeadStatusSchema,
  reason: z.string().trim().min(3).max(300)
});

export type AdminLoginInput = z.infer<typeof AdminLoginSchema>;
export type AdminProfile = z.infer<typeof AdminProfileSchema>;
export type AdminLoginResponse = z.infer<typeof AdminLoginResponseSchema>;
export type AdminLeadUpdateInput = z.infer<typeof AdminLeadUpdateSchema>;

import { z } from "zod";
import { IsoDateTimeSchema, UuidSchema } from "./primitives.js";

export const AdminRoleSchema = z.enum(["SUPERADMIN", "OPS_MANAGER", "SUPPORT", "AUDITOR", "VIEWER"]);
export type AdminRole = z.infer<typeof AdminRoleSchema>;

export const AdminLoginSchema = z.object({
  username: z.string().trim().min(3).max(64),
  password: z.string().min(6).max(200),
  totpCode: z.string().regex(/^\d{6}$/, "رمز التحقق يجب أن يكون 6 أرقام").optional()
});

export const AdminProfileSchema = z.object({
  id: UuidSchema,
  username: z.string(),
  role: AdminRoleSchema
});

export const AdminLoginResponseSchema = z.object({
  token: z.string().min(16),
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

export const AdminOfferCreateSchema = z.object({
  provider: z.string().trim().min(2).max(120),
  premium: z.coerce.number().positive().max(10_000_000),
  currency: z.literal("SAR").default("SAR"),
  expiresAt: z.string().datetime({ offset: true }).optional(),
  notes: z.string().trim().max(500).optional()
});

export const AdminOfferSchema = z.object({
  id: UuidSchema,
  quoteRequestId: UuidSchema,
  provider: z.string(),
  premium: z.number(),
  currency: z.string(),
  expiresAt: IsoDateTimeSchema.nullable(),
  createdAt: IsoDateTimeSchema
});

export const FeatureFlagUpdateSchema = z.object({
  enabled: z.boolean(),
  reason: z.string().trim().min(3).max(300)
});

export const FeatureFlagSchema = z.object({
  key: z.string(),
  enabled: z.boolean(),
  rulesJson: z.unknown().nullable(),
  updatedAt: IsoDateTimeSchema
});

export type AdminOfferCreateInput = z.infer<typeof AdminOfferCreateSchema>;
export type FeatureFlagUpdateInput = z.infer<typeof FeatureFlagUpdateSchema>;

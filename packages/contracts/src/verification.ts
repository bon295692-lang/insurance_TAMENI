import { z } from "zod";
import { IsoDateTimeSchema, UuidSchema } from "./primitives.js";

export const VerificationProviderSchema = z.enum(["nafath", "sms_otp"]);
export const VerificationStatusSchema = z.enum(["requested", "pending", "verified", "failed", "expired"]);

export const VerificationRequestSchema = z.object({
  id: UuidSchema,
  subjectType: z.enum(["visitor", "application"]),
  subjectId: UuidSchema,
  provider: VerificationProviderSchema,
  providerRef: z.string().optional(),
  status: VerificationStatusSchema,
  verifiedAt: IsoDateTimeSchema.optional()
});

export type VerificationProvider = z.infer<typeof VerificationProviderSchema>;
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;
export type VerificationRequest = z.infer<typeof VerificationRequestSchema>;

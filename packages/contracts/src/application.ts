import { z } from "zod";
import { IsoDateTimeSchema, UuidSchema } from "./primitives.js";

export const ApplicationStatusSchema = z.enum([
  "draft",
  "submitted",
  "under_review",
  "quoted",
  "accepted",
  "policy_issued",
  "cancelled"
]);

export const ApplicationSchema = z.object({
  id: UuidSchema,
  quoteRequestId: UuidSchema,
  selectedOfferId: UuidSchema.optional(),
  status: ApplicationStatusSchema,
  submittedAt: IsoDateTimeSchema.optional(),
  policyNumber: z.string().optional()
});

export const PolicySchema = z.object({
  id: UuidSchema,
  applicationId: UuidSchema,
  insurer: z.string(),
  policyNumber: z.string(),
  startDate: z.string().date(),
  endDate: z.string().date(),
  documentId: UuidSchema.optional()
});

export type ApplicationStatus = z.infer<typeof ApplicationStatusSchema>;
export type Application = z.infer<typeof ApplicationSchema>;
export type Policy = z.infer<typeof PolicySchema>;

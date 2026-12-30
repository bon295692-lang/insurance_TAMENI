import { z } from "zod";
import { IsoDateTimeSchema } from "./primitives.js";

/**
 * Client form submission envelope.
 *
 * `formData` intentionally accepts any JSON object so new client form fields
 * are stored and displayed without breaking older clients or losing data.
 * Sensitive keys are redacted server-side before persistence.
 */
export const FormSubmissionInputSchema = z
  .object({
    formType: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(/^[a-zA-Z0-9_-]+$/, "Invalid form type"),
    step: z.string().trim().max(160).optional(),
    formData: z.record(z.unknown()),
    formId: z.string().trim().min(1).max(160).optional(),
    event: z.string().trim().min(1).max(80).optional(),
    submittedAt: IsoDateTimeSchema.optional(),
    clientUuid: z.string().trim().min(1).max(160).optional()
  })
  .strict();

export const FormSubmissionResponseSchema = z.object({
  formSubmission: z.object({
    id: z.string().uuid(),
    visitorId: z.string().uuid(),
    formType: z.string(),
    step: z.string().nullable(),
    createdAt: IsoDateTimeSchema,
    submittedAt: IsoDateTimeSchema.nullable(),
    redactedFields: z.array(z.string())
  })
});

export type FormSubmissionInput = z.infer<typeof FormSubmissionInputSchema>;
export type FormSubmissionResponse = z.infer<typeof FormSubmissionResponseSchema>;

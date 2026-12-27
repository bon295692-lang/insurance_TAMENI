import { z } from "zod";

export const UuidSchema = z.string().uuid();
export const IsoDateTimeSchema = z.string().datetime({ offset: true });
export const CurrencySchema = z.enum(["SAR"]);
export const LocaleSchema = z.enum(["ar", "en"]).default("ar");

export const PaginationQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const ProblemDetailsSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string(),
    details: z.unknown().optional()
  })
});

export type ProblemDetails = z.infer<typeof ProblemDetailsSchema>;

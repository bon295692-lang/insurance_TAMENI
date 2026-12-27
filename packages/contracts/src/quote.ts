import { z } from "zod";
import { CurrencySchema, IsoDateTimeSchema, UuidSchema } from "./primitives.js";

export const QuoteProductSchema = z.enum(["motor", "health"]);
export type QuoteProduct = z.infer<typeof QuoteProductSchema>;

const SaudiPhoneSchema = z
  .string()
  .regex(/^(?:\+9665|05)\d{8}$/, "رقم الجوال يجب أن يبدأ بـ 05 أو +9665");

export const MotorQuoteInputSchema = z
  .object({
    productType: z.literal("motor"),
    consent: z.literal(true),
    fullName: z.string().trim().min(3).max(120),
    phone: SaudiPhoneSchema,
    email: z.string().email().optional(),
    city: z.string().trim().min(2).max(80),
    vehicle: z.object({
      make: z.string().trim().min(2).max(80),
      model: z.string().trim().min(1).max(80),
      year: z.coerce.number().int().min(1990).max(2100),
      usage: z.enum(["private", "commercial"]).default("private")
    })
  })
  .strict();

export const HealthQuoteInputSchema = z
  .object({
    productType: z.literal("health"),
    consent: z.literal(true),
    fullName: z.string().trim().min(3).max(120),
    phone: SaudiPhoneSchema,
    email: z.string().email().optional(),
    city: z.string().trim().min(2).max(80),
    household: z.object({
      members: z.coerce.number().int().min(1).max(15),
      ages: z.array(z.coerce.number().int().min(0).max(120)).max(15)
    })
  })
  .strict();

export const QuoteRequestInputSchema = z.discriminatedUnion("productType", [
  MotorQuoteInputSchema,
  HealthQuoteInputSchema
]);

export const QuoteRequestSchema = z.object({
  id: UuidSchema,
  productType: QuoteProductSchema,
  status: z.enum(["new", "reviewing", "quoted", "converted", "lost"]),
  createdAt: IsoDateTimeSchema
});

export const QuoteOfferSchema = z.object({
  id: UuidSchema,
  quoteRequestId: UuidSchema,
  provider: z.string(),
  premium: z.number().nonnegative(),
  currency: CurrencySchema,
  expiresAt: IsoDateTimeSchema.optional()
});

export type QuoteRequestInput = z.infer<typeof QuoteRequestInputSchema>;
export type QuoteRequest = z.infer<typeof QuoteRequestSchema>;
export type QuoteOffer = z.infer<typeof QuoteOfferSchema>;

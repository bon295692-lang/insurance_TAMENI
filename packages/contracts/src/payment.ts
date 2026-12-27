import { z } from "zod";
import { CurrencySchema, IsoDateTimeSchema, UuidSchema } from "./primitives.js";

export const PaymentStatusSchema = z.enum([
  "created",
  "pending",
  "authorized",
  "captured",
  "failed",
  "expired",
  "refunded"
]);

export const PaymentAttemptSchema = z.object({
  id: UuidSchema,
  applicationId: UuidSchema,
  pspRef: z.string(),
  amount: z.number().nonnegative(),
  currency: CurrencySchema,
  status: PaymentStatusSchema,
  last4: z.string().length(4).optional(),
  brand: z.string().optional(),
  createdAt: IsoDateTimeSchema
});

export const CheckoutSessionRequestSchema = z.object({
  applicationId: UuidSchema,
  idempotencyKey: z.string().min(16).max(128)
});

export const CheckoutSessionResponseSchema = z.object({
  paymentAttemptId: UuidSchema,
  checkoutUrl: z.string().url(),
  expiresAt: IsoDateTimeSchema
});

export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;
export type PaymentAttempt = z.infer<typeof PaymentAttemptSchema>;
export type CheckoutSessionRequest = z.infer<typeof CheckoutSessionRequestSchema>;
export type CheckoutSessionResponse = z.infer<typeof CheckoutSessionResponseSchema>;

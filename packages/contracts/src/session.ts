import { z } from "zod";
import { IsoDateTimeSchema, UuidSchema } from "./primitives.js";

export const VisitorSessionSchema = z.object({
  visitorId: UuidSchema,
  expiresAt: IsoDateTimeSchema,
  csrfToken: z.string().min(16)
});

export const SessionResponseSchema = z.object({
  session: VisitorSessionSchema
});

export type VisitorSession = z.infer<typeof VisitorSessionSchema>;
export type SessionResponse = z.infer<typeof SessionResponseSchema>;

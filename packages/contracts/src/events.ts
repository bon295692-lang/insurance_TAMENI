import { z } from "zod";
import { IsoDateTimeSchema } from "./primitives.js";

export const RealtimeEventTypes = z.enum([
  "notification:new",
  "chat:message",
  "chat:typing",
  "presence:update",
  "payment:status"
]);

export const RealtimeEnvelopeSchema = z.object({
  v: z.literal(1),
  id: z.string(),
  type: RealtimeEventTypes,
  ts: IsoDateTimeSchema,
  correlationId: z.string().optional(),
  payload: z.unknown()
});

export type RealtimeEventType = z.infer<typeof RealtimeEventTypes>;
export type RealtimeEnvelope = z.infer<typeof RealtimeEnvelopeSchema>;

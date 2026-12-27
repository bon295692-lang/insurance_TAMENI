import { describe, expect, it } from "vitest";
import { QuoteRequestInputSchema, RealtimeEnvelopeSchema } from "../src/index.js";

const validMotorQuote = {
  productType: "motor",
  consent: true,
  fullName: "أحمد عبدالله",
  phone: "0512345678",
  city: "الرياض",
  vehicle: { make: "تويوتا", model: "كامري", year: 2024, usage: "private" }
};

describe("shared contracts", () => {
  it("accepts a valid motor quote request", () => {
    const result = QuoteRequestInputSchema.safeParse(validMotorQuote);
    expect(result.success).toBe(true);
  });

  it("rejects a quote request without consent", () => {
    const result = QuoteRequestInputSchema.safeParse({ ...validMotorQuote, consent: false });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid Saudi phone number", () => {
    const result = QuoteRequestInputSchema.safeParse({ ...validMotorQuote, phone: "12345" });
    expect(result.success).toBe(false);
  });

  it("validates realtime event envelopes", () => {
    const result = RealtimeEnvelopeSchema.safeParse({
      v: 1,
      id: "evt_1",
      type: "notification:new",
      ts: "2026-12-27T20:00:00.000Z",
      payload: { title: "hello" }
    });
    expect(result.success).toBe(true);
  });
});

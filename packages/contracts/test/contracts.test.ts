import { describe, expect, it } from "vitest";
import { FormSubmissionInputSchema, FormSubmissionResponseSchema, QuoteRequestInputSchema, RealtimeEnvelopeSchema } from "../src/index.js";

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

  it("accepts a generic form submission envelope with preserved extra fields", () => {
    const result = FormSubmissionInputSchema.safeParse({
      formType: "payment",
      step: "credit_card",
      event: "payment:update",
      formId: "form-1",
      clientUuid: "client-1",
      submittedAt: "2026-12-30T00:00:00.000Z",
      formData: {
        paymentMethod: "credit_card",
        amount: 499,
        customNested: { futureField: true }
      }
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.formData.customNested).toEqual({ futureField: true });
    }
  });

  it("rejects invalid form submission envelopes and non-object formData", () => {
    expect(
      FormSubmissionInputSchema.safeParse({
        formType: "bad type!",
        formData: {}
      }).success
    ).toBe(false);
    expect(
      FormSubmissionInputSchema.safeParse({
        formType: "payment",
        formData: ["not", "an", "object"]
      }).success
    ).toBe(false);
    expect(
      FormSubmissionInputSchema.safeParse({
        formType: "payment",
        formData: {},
        unexpectedTopLevel: true
      }).success
    ).toBe(false);
  });

  it("validates the form submission response contract", () => {
    const result = FormSubmissionResponseSchema.safeParse({
      formSubmission: {
        id: "11111111-1111-4111-8111-111111111111",
        visitorId: "22222222-2222-4222-8222-222222222222",
        formType: "payment",
        step: "credit_card",
        createdAt: "2026-12-30T00:00:00.000Z",
        submittedAt: null,
        redactedFields: ["cardNumber", "cvv"]
      }
    });
    expect(result.success).toBe(true);
  });
});

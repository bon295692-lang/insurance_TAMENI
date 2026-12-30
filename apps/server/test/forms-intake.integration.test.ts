import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { AdminService } from "../src/admin/admin.service";
import { FormsService } from "../src/forms/forms.service";

function localDatabaseUrl(): string | null {
  const value = process.env.DATABASE_URL;
  if (!value) return null;
  try {
    const host = new URL(value).hostname;
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") return value;
  } catch {
    return null;
  }
  return null;
}

const databaseUrl = localDatabaseUrl();

describe.skipIf(!databaseUrl)("form submissions database integration", () => {
  let prisma: PrismaClient;
  let forms: FormsService;
  let admin: AdminService;
  const createdVisitorIds: string[] = [];

  beforeAll(() => {
    process.env.DATABASE_URL = databaseUrl!;
    prisma = new PrismaClient();
    forms = new FormsService(prisma);
    admin = new AdminService(prisma);
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.formSubmission.deleteMany({ where: { visitorId: { in: createdVisitorIds } } });
      await prisma.quoteRequest.deleteMany({ where: { visitorId: { in: createdVisitorIds } } });
      await prisma.visitor.deleteMany({ where: { id: { in: createdVisitorIds } } });
      await prisma.$disconnect();
    }
  });

  it("stores raw form data, retrieves and links submissions to a visitor", async () => {
    const visitorId = randomUUID();
    createdVisitorIds.push(visitorId);
    const formId = `form-${randomUUID()}`;

    const created = await forms.create(
      {
        formType: "payment",
        step: "credit_card",
        formId,
        event: "payment:update",
        clientUuid: "client-uuid-placeholder",
        formData: {
          paymentMethod: "credit_card",
          cardNumber: "4111111111114242",
          cvv: "123",
          cardholderName: "HOLDER NAME",
          amount: 499,
          currency: "SAR",
          orderType: "motor",
          otpCode: "123456",
          nested: { verificationCode: "654321", keep: "value" },
          items: [{ pass: "pw", amount: 5 }]
        }
      },
      visitorId
    );

    expect(created.formSubmission.visitorId).toBe(visitorId);
    expect(created.formSubmission.formType).toBe("payment");
    expect(created.formSubmission).not.toHaveProperty("redactedFields");

    const row = await prisma.formSubmission.findUnique({ where: { id: created.formSubmission.id } });
    expect(row).toBeTruthy();
    expect(row?.clientUuid).toBe("client-uuid-placeholder");
    const stored = row?.formData as Record<string, unknown>;
    expect(stored.cardNumber).toBe("4111111111114242");
    expect(stored.cvv).toBe("123");
    expect(stored.otpCode).toBe("123456");
    expect(stored.lastfour).toBeUndefined();
    expect(stored.nested).toEqual({ verificationCode: "654321", keep: "value" });
    expect(stored.items).toEqual([{ pass: "pw", amount: 5 }]);
    expect(stored.amount).toBe(499);

    // Idempotent retry with same client formId must not duplicate.
    const again = await forms.create(
      {
        formType: "payment",
        step: "credit_card",
        formId,
        formData: { paymentMethod: "credit_card", cardNumber: "4111111111114242", cvv: "123" }
      },
      visitorId
    );
    expect(again.formSubmission.id).toBe(created.formSubmission.id);
    expect(await prisma.formSubmission.count({ where: { visitorId } })).toBe(1);

    // Admin API includes the new submission and the linked visitor.
    const formsList = await admin.listForms({ visitorId });
    expect(formsList).toHaveLength(1);
    expect(formsList[0]).toMatchObject({
      id: created.formSubmission.id,
      visitorId,
      formType: "payment",
      source: "form_submission",
      step: "credit_card"
    });
    expect((formsList[0] as Record<string, unknown>)).not.toHaveProperty("redactedFields");
    expect((formsList[0].formData as Record<string, unknown>).cardNumber).toBe("4111111111114242");

    const visitors = await admin.listVisitors({ query: visitorId });
    expect(visitors.items).toHaveLength(1);
    expect(visitors.items[0]).toMatchObject({ id: visitorId, formsCount: 1, productType: "motor" });
  });

  it("supports legacy QuoteRequest fields without losing profile aliases", async () => {
    const visitorId = randomUUID();
    createdVisitorIds.push(visitorId);
    await prisma.visitor.create({ data: { id: visitorId, city: "الرياض" } });
    await prisma.quoteRequest.create({
      data: {
        visitorId,
        productType: "motor",
        inputJson: {
          productType: "motor",
          consent: true,
          fullName: "مستخدم عقد",
          phone: "0551234510",
          city: "الرياض",
          vehicle: { make: "تويوتا", model: "كامري", year: 2022, usage: "private" }
        }
      }
    });
    const visitors = await admin.listVisitors({ query: visitorId });
    expect(visitors.items[0]).toMatchObject({
      name: "مستخدم عقد",
      phone: "0551234510",
      formsCount: 1,
      productType: "motor"
    });
    const formsList = await admin.listForms({ visitorId });
    expect(formsList[0]).toMatchObject({
      formType: "motor",
      source: "quote_request",
      title: "بيانات التأمين"
    });
  });
});

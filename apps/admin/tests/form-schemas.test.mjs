import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatScalarValue,
  getAttachmentSource,
  getFieldLabel,
  getFormDisplayTitle,
  getFormStepLabel,
  getOrderedFieldEntries,
  normalizeFormData,
  resolveFormType,
  searchableFormText,
} from "../src/lib/formSchemas.ts";

test("detects legacy QuoteRequest rows and new form types", () => {
  assert.equal(
    resolveFormType({
      id: "legacy-motor",
      formType: "motor",
      source: "quote_request",
      formData: { productType: "motor", fullName: "مستخدم", phone: "0551234510", vehicle: { make: "تويوتا" } },
    }),
    "quote_motor"
  );
  assert.equal(
    resolveFormType({
      id: "legacy-health",
      formType: "health",
      source: "quote_request",
      formData: { productType: "health", household: { members: 2, ages: [30, 28] } },
    }),
    "quote_health"
  );
  assert.equal(
    resolveFormType({
      id: "booking",
      formType: "booking",
      formData: { documentOwnerName: "مستخدم", step: "insurance_details_submitted" },
    }),
    "booking"
  );
  assert.equal(
    resolveFormType({
      id: "payment",
      formType: "payment",
      formData: { paymentMethod: "bank_transfer", amount: 100 },
    }),
    "payment"
  );
  assert.equal(resolveFormType({ id: "health", formType: "health_care", formData: { UID: "1", step: "healthcare step1" } }), "health_care");
  assert.equal(resolveFormType({ id: "pin-alias", formType: "pinu_verification", formData: { pin: "****" } }), "pin_verification");
});

test("infers form types when formType is missing or unknown", () => {
  assert.equal(resolveFormType({ id: "1", formData: { paymentMethod: "credit_card", amount: 10 } }), "payment");
  assert.equal(resolveFormType({ id: "2", formData: { otpCode: "****" } }), "otp_verification");
  assert.equal(resolveFormType({ id: "3", formData: { policyNumber: "POL-1" } }), "policy");
  assert.equal(resolveFormType({ id: "4", formData: { birthDate: "01-1990", monthName: "محرم" } }), "birthdate");
  assert.equal(resolveFormType({ id: "5", formData: { documentOwnerName: "مستخدم", serialNumber: "123" } }), "booking");
  assert.equal(resolveFormType({ id: "6", formData: { name: "مستخدم", id: "1012345678", phone: "0551234510" } }), "contact");
  assert.equal(resolveFormType({ id: "7", formData: { address: "عنوان", street: "شارع" } }), "address");
  assert.equal(resolveFormType({ id: "8", formData: { iban: "SA0000000000000000000000" } }), "ipan");
  assert.equal(resolveFormType({ id: "9", formData: { futureField: true } }), "unknown");
});

test("unwraps legacy envelopes while preserving every field", () => {
  const data = normalizeFormData({
    id: "wrapped",
    formType: "payment",
    formData: {
      type: "payment_form_submitted",
      formData: { paymentMethod: "credit_card", amount: 499, futureField: { nested: true } },
      userId: "user-1",
      formId: "form-1",
    },
  });
  assert.deepEqual(data, {
    type: "payment_form_submitted",
    userId: "user-1",
    formId: "form-1",
    paymentMethod: "credit_card",
    amount: 499,
    futureField: { nested: true },
  });
});

test("orders known fields, preserves unknown fields and labels them in Arabic", () => {
  const entries = getOrderedFieldEntries({
    id: "booking",
    formType: "booking",
    formData: {
      documentOwnerName: "مستخدم تجريبي",
      phoneNumber: "0551234510",
      unknownField: "قيمة إضافية",
      step: "insurance_details_submitted",
    },
  });
  assert.deepEqual(
    entries.ordered.map((entry) => entry.key),
    ["documentOwnerName", "phoneNumber", "step"]
  );
  assert.equal(entries.ordered[0].label, "الاسم");
  assert.equal(entries.ordered[1].label, "رقم الجوال");
  assert.deepEqual(entries.extra, [{ key: "unknownField", label: "unknownField", value: "قيمة إضافية" }]);
  assert.equal(getFieldLabel("paymentMethod"), "طريقة الدفع");
  assert.equal(getFieldLabel("documentOwnerName"), "الاسم");
});

test("keeps sensitive raw fields available for dynamic card rendering", () => {
  const entries = getOrderedFieldEntries({
    id: "raw",
    formType: "payment",
    formData: {
      paymentMethod: "credit_card",
      cardNumber: "4111111111114242",
      cvv: "123",
      nested: { verificationCode: "654321" },
    },
  });
  const all = [...entries.ordered, ...entries.extra];
  assert.equal(all.find((entry) => entry.key === "cardNumber")?.value, "4111111111114242");
  assert.equal(all.find((entry) => entry.key === "cvv")?.value, "123");
  assert.deepEqual(all.find((entry) => entry.key === "nested")?.value, { verificationCode: "654321" });
});

test("builds readable titles and steps", () => {
  assert.equal(
    getFormDisplayTitle({
      id: "1",
      formType: "booking",
      step: "insurance_details_submitted",
      formData: { documentOwnerName: "مستخدم" },
    }),
    "نموذج الحجز — بيانات التأمين"
  );
  assert.equal(
    getFormDisplayTitle({
      id: "2",
      formType: "payment",
      formData: { paymentMethod: "bank_transfer", amount: 1 },
    }),
    "الدفع — تحويل بنكي"
  );
  assert.equal(
    getFormDisplayTitle({
      id: "3",
      formType: "health",
      source: "quote_request",
      formData: { productType: "health", household: { members: 1, ages: [20] } },
    }),
    "طلب عرض سعر — التأمين الصحي"
  );
  assert.equal(getFormStepLabel("health_care", "healthcare step3"), "الإفصاحات");
});

test("formats scalar values and searchable values with locale labels", () => {
  assert.equal(formatScalarValue("paymentMethod", "bank_transfer"), "تحويل بنكي");
  assert.equal(formatScalarValue("orderType", "motor"), "تأمين مركبات");
  assert.equal(formatScalarValue("insuranceType", "thirdparty"), "ضد الغير");
  assert.equal(formatScalarValue("mode", "cancel"), "إلغاء");
  assert.equal(formatScalarValue("acceptTerms", true), "نعم");
  assert.equal(formatScalarValue("otpCode", "****"), "****");
  const text = searchableFormText({
    id: "1",
    formType: "payment",
    formData: { paymentMethod: "bank_transfer", receipt: { fileName: "receipt-test.png" } },
  });
  assert.ok(text.includes("receipt-test.png"));
  assert.ok(text.includes("payment"));
});

test("accepts safe attachments only and never returns unsafe URLs", () => {
  const receipt = getAttachmentSource("receipt", {
    fileName: "receipt.png",
    dataUrl: "data:image/png;base64,AAAA",
    size: 10,
  });
  assert.equal(receipt?.src, "data:image/png;base64,AAAA");
  assert.equal(receipt?.fileName, "receipt.png");
  assert.equal(getAttachmentSource("receipt", { dataUrl: "javascript:alert(1)" }), null);
  assert.equal(getAttachmentSource("faceImageB64", "A".repeat(64))?.src.startsWith("data:image/jpeg;base64,"), true);
  assert.equal(getAttachmentSource("receipt", "data:text/html;base64,AAAA"), null);
});

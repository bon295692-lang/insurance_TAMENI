import { describe, expect, it } from "vitest";
import { redactFormData } from "../src/forms/redaction";
import { deriveProductType, extractProfileFields, titleForFormSubmission } from "../src/forms/normalization";

describe("form submission redaction", () => {
  it("removes card number, cvv, OTP, PIN and passwords while deriving lastfour", () => {
    const result = redactFormData({
      paymentMethod: "credit_card",
      cardNumber: "4111 1111 1111 4242",
      cvv: "123",
      cardholderName: "HOLDER NAME",
      expiryMonth: "12",
      expiryYear: "2030",
      password: "secret",
      pin: "9876",
      otpCode: "123456",
      nested: { verificationCode: "654321", keep: "value" },
      items: [{ pass: "pw", amount: 5 }],
      receipt: { fileName: "receipt.png", dataUrl: "data:image/png;base64,AAAA", size: 10 }
    });

    expect(result.redactedFields).toEqual([
      "cardNumber",
      "cvv",
      "items[0].pass",
      "nested.verificationCode",
      "otpCode",
      "password",
      "pin"
    ]);
    expect(result.formData.cardNumber).toBeUndefined();
    expect(result.formData.cvv).toBeUndefined();
    expect(result.formData.password).toBeUndefined();
    expect(result.formData.pin).toBeUndefined();
    expect(result.formData.otpCode).toBeUndefined();
    expect(result.formData.nested).toEqual({ keep: "value" });
    expect(result.formData.items).toEqual([{ amount: 5 }]);
    expect(result.formData.lastfour).toBe("4242");
    expect(result.formData.receipt).toEqual({
      fileName: "receipt.png",
      dataUrl: "data:image/png;base64,AAAA",
      size: 10
    });
  });

  it("keeps existing lastfour and non-sensitive fields untouched", () => {
    const result = redactFormData({
      paymentMethod: "bank_transfer",
      amount: 499,
      lastfour: "1111",
      pan: "4000000000001111",
      orderMeta: { quoteId: "q1", companyName: "شركة" }
    });
    expect(result.redactedFields).toEqual(["pan"]);
    expect(result.formData.lastfour).toBe("1111");
    expect(result.formData.amount).toBe(499);
    expect(result.formData.orderMeta).toEqual({ quoteId: "q1", companyName: "شركة" });
  });
});

describe("form normalization helpers", () => {
  it("derives titles and product types for known and unknown forms", () => {
    expect(titleForFormSubmission("booking", "insurance_details_submitted", {})).toBe(
      "نموذج الحجز — بيانات التأمين"
    );
    expect(titleForFormSubmission("payment", "bank_transfer", {})).toBe("الدفع");
    expect(titleForFormSubmission("custom_form", null, {})).toBe("custom_form");
    expect(deriveProductType("health_care", {})).toBe("health");
    expect(deriveProductType("payment", { orderType: "motor" })).toBe("motor");
    expect(deriveProductType("contact", {})).toBe("");
  });

  it("extracts profile aliases from legacy and new form shapes", () => {
    expect(
      extractProfileFields({
        fullName: "مستخدم تجريبي",
        phone: "0551234510",
        city: "الرياض",
        vehicle: { make: "تويوتا" }
      })
    ).toMatchObject({ name: "مستخدم تجريبي", phone: "0551234510" });

    expect(
      extractProfileFields({
        documentOwnerName: "مستخدم جديد",
        phoneNumber: "0500000000",
        nationalIdIqama: "1012345678",
        page: "/details"
      })
    ).toMatchObject({
      name: "مستخدم جديد",
      phone: "0500000000",
      nationalId: "1012345678",
      currentPage: "/details"
    });
  });
});

import { describe, expect, it } from "vitest";
import { deriveProductType, extractProfileFields, titleForFormSubmission } from "../src/forms/normalization";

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

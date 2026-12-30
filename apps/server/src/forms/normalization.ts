export const FORM_TYPE_TITLES: Record<string, string> = {
  booking: "نموذج الحجز",
  health_care: "التأمين الطبي",
  payment: "الدفع",
  otp_verification: "رمز التحقق",
  alinma_verification: "تأكيد مصرف الإنماء",
  pin_verification: "رمز ATM",
  birthdate: "تاريخ الميلاد",
  policy: "وثيقة التأمين",
  phone_verification: "التحقق من الجوال",
  nafath_verification: "التحقق من نفاذ",
  naflogin: "تسجيل دخول نفاذ",
  nafotp: "رمز نفاذ",
  nafthpic: "صورة نفاذ",
  nafthpic_verification: "التحقق من صورة نفاذ",
  rajlogin: "تسجيل دخول الراجحي",
  rajonline: "الراجحي أونلاين",
  address: "العنوان",
  contact: "اتصل بنا",
  ipan: "رقم الآيبان",
  motor: "بيانات التأمين",
  health: "التأمين الصحي"
};

const BOOKING_STEP_TITLES: Record<string, string> = {
  insurance_form_submitted: "البيانات الأساسية",
  insurance_details_submitted: "بيانات التأمين",
  insurance_selection_thirdparty: "قائمة الأسعار - ضد الغير",
  insurance_selection_comprehensive: "قائمة الأسعار - شامل",
  insurance_selection_plus: "قائمة الأسعار - بلس"
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function unwrapFormData(value: unknown): Record<string, unknown> {
  const record = asRecord(value);
  if (record.formData && typeof record.formData === "object" && !Array.isArray(record.formData)) {
    return asRecord(record.formData);
  }
  return record;
}

export function titleForFormSubmission(formType: string, step: string | null, formData: unknown): string {
  const normalizedType = formType.toLowerCase();
  if (normalizedType === "booking" && step && BOOKING_STEP_TITLES[step]) {
    return `نموذج الحجز — ${BOOKING_STEP_TITLES[step]}`;
  }
  const title = FORM_TYPE_TITLES[normalizedType];
  if (title) return title;
  const data = unwrapFormData(formData);
  const stepValue = typeof data.step === "string" ? data.step : "";
  if (stepValue && BOOKING_STEP_TITLES[stepValue]) {
    return `نموذج الحجز — ${BOOKING_STEP_TITLES[stepValue]}`;
  }
  return normalizedType;
}

export function deriveProductType(formType: string, formData: unknown): string {
  const type = formType.toLowerCase();
  if (type === "health_care" || type === "health" || type === "health_members" || type === "health_declarations" || type === "health_quotes") {
    return "health";
  }
  if (type === "booking" || type === "motor") return "motor";
  const data = unwrapFormData(formData);
  const orderType = typeof data.orderType === "string" ? data.orderType.toLowerCase() : "";
  if (orderType === "health" || orderType === "motor" || orderType === "booking") return orderType;
  const productType = typeof data.productType === "string" ? data.productType.toLowerCase() : "";
  if (productType === "health" || productType === "motor") return productType;
  return "";
}

export function extractProfileFields(formData: unknown): {
  name: string;
  phone: string;
  nationalId: string;
  currentPage: string;
  statusNote: string;
} {
  const input = asRecord(formData);
  const profile = asRecord(input.vicinfomainCarInfo ?? input);
  const pick = (...keys: string[]): string => {
    for (const source of [profile, input]) {
      for (const key of keys) {
        const value = source[key];
        if (typeof value === "string" && value.trim()) return value.trim();
        if (typeof value === "number" && Number.isFinite(value)) return String(value);
      }
    }
    return "";
  };
  return {
    name: pick("documentOwnerName", "fullName", "name", "customerName"),
    phone: pick("phoneNumber", "phone", "customerPhone"),
    nationalId: pick("nationalIdIqama", "nationalId", "id", "customerId", "idNumber"),
    currentPage: pick("page", "currentPage"),
    statusNote: pick("statusNote")
  };
}

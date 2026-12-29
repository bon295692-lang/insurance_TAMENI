import type { CardInfo, PaymentFormData } from "./types";

export const CARD_BRANDS = {
  VISA: "/assets/visa.png",
  MASTERCARD: "/assets/MASTERCARD-c-cbvoz1.png",
  MADA: "/assets/madaa-BuWw8utV.png",
} as const;

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function formatCardNumber(value: string): string {
  const digits = digitsOnly(value).slice(0, 16);
  return digits.replace(/(.{4})/g, "$1 ").trim();
}

export function luhnCheck(value: string): boolean {
  const digits = digitsOnly(value);
  if (digits.length < 12) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits.charAt(i));
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

export function validateCardNumber(value: string): string | null {
  const digits = digitsOnly(value);
  if (!digits) return "رقم البطاقة مطلوب";
  if (digits.length < 16) return "رقم البطاقة قصير جداً";
  if (digits.length > 19) return "رقم البطاقة طويل جداً";
  if (!luhnCheck(digits)) return "رقم البطاقة غير صحيح";
  return null;
}

export function validateExpiryMonth(value: string): string | null {
  if (!value) return "الشهر مطلوب";
  const month = Number.parseInt(value, 10);
  if (!Number.isFinite(month) || month < 1 || month > 12) return "الشهر غير صحيح";
  return null;
}

export function validateExpiryYear(value: string): string | null {
  if (!value) return "السنة مطلوبة";
  const year = Number.parseInt(value, 10);
  const currentYear = new Date().getFullYear();
  if (!Number.isFinite(year) || year < currentYear - 20 || year > currentYear + 30) return "السنة غير صحيحة";
  return null;
}

export function validateExpiryDate(month: string, year: string): string | null {
  const monthError = validateExpiryMonth(month);
  if (monthError) return monthError;
  const yearError = validateExpiryYear(year);
  if (yearError) return yearError;
  const m = Number.parseInt(month, 10);
  const y = Number.parseInt(year, 10);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (y < currentYear || (y === currentYear && m < currentMonth)) {
    return "البطاقة منتهية الصلاحية";
  }
  return null;
}

export function validateCvv(value: string): string | null {
  if (!value) return "رمز الأمان مطلوب";
  if (!/^\d+$/.test(value)) return "رمز الأمان يجب أن يحتوي على أرقام فقط";
  if (value.length < 3 || value.length > 4) return "رمز الأمان يجب أن يكون 3 أو 4 أرقام";
  return null;
}

export function validateCardholderName(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "اسم حامل البطاقة مطلوب";
  if (trimmed.length < 3) return "الاسم قصير جداً";
  return null;
}

export interface PaymentFormErrors {
  cardNumber?: string;
  cardholderName?: string;
  cvv?: string;
  expiryMonth?: string;
  expiryYear?: string;
}

export function validatePaymentForm(values: {
  cardNumber: string;
  cardholderName: string;
  cvv: string;
  expiryMonth: string;
  expiryYear: string;
}): PaymentFormErrors {
  const errors: PaymentFormErrors = {};
  const cardNumber = validateCardNumber(values.cardNumber);
  if (cardNumber) errors.cardNumber = cardNumber;
  const name = validateCardholderName(values.cardholderName);
  if (name) errors.cardholderName = name;
  const cvv = validateCvv(values.cvv);
  if (cvv) errors.cvv = cvv;
  const expiry = validateExpiryDate(values.expiryMonth, values.expiryYear);
  if (expiry) {
    if (!values.expiryMonth) errors.expiryMonth = "الشهر مطلوب";
    if (!values.expiryYear) errors.expiryYear = "السنة مطلوبة";
    if (!errors.expiryMonth && !errors.expiryYear) errors.expiryMonth = expiry;
  }
  return errors;
}

/** BIN lookup mirroring the reference NFC table (settles brand / issuer / bank logo). */
export function lookupCardBin(cardNumber: string): CardInfo {
  const digits = digitsOnly(cardNumber);
  const first = digits.charAt(0);
  let brandType: CardInfo["brandType"] = "";
  if (first === "4") brandType = "VISA";
  else if (/^5[1-5]/.test(digits) || /^2(2[2-9]|[3-6]|7[01]|720)/.test(digits)) brandType = "MASTERCARD";
  else if (/^(4|5|6)/.test(digits)) brandType = "MADA";

  const bin = digits.slice(0, 4);
  let bankName = "البنك المصدر للبطاقة";
  let bankImage = "/assets/bks/atm-logo.png";
  if (["4588", "4587", "4817", "4106"].includes(bin)) {
    bankName = "مصرف الراجحي";
    bankImage = "/assets/bks/rajhi.png";
  } else if (["4030", "4006", "4107"].includes(bin)) {
    bankName = "مصرف الإنماء";
    bankImage = "/assets/bks/alinma.png";
  } else if (["4468", "4408"].includes(bin)) {
    bankName = "البنك السعودي الأول";
    bankImage = "/assets/bks/awwal.png";
  } else if (["4478", "4409"].includes(bin)) {
    bankName = "بنك الرياض";
    bankImage = "/assets/bks/RIYADBANK.jpg";
  } else if (["4563", "4283"].includes(bin)) {
    bankName = "بنك الجزيرة";
    bankImage = "/assets/bks/BANK_AL_JAZIRA.jpg";
  } else if (["4061", "4228", "4092"].includes(bin)) {
    bankName = "البنك الأهلي السعودي";
    bankImage = "/assets/bks/Saudi_National_Bank_Logo.svg.png";
  }
  return {
    brandType,
    level: brandType === "VISA" ? "VISA SECURE" : brandType,
    bankImage,
    bankName,
  };
}

export function isAlRajhiCard(cardNumber: string): boolean {
  return lookupCardBin(cardNumber).bankName === "مصرف الراجحي";
}

export function maskCardNumber(cardNumber: string): string {
  const digits = digitsOnly(cardNumber);
  if (digits.length < 4) return "•••• •••• •••• ••••";
  const last4 = digits.slice(-4);
  return `•••• •••• •••• ${last4}`;
}

export function buildPaymentPayload(
  form: {
    paymentMethod: PaymentFormData["paymentMethod"];
    cardNumber: string;
    cardholderName: string;
    cvv: string;
    expiryMonth: string;
    expiryYear: string;
  },
  amount: number,
  orderType: PaymentFormData["orderType"],
  orderMeta?: PaymentFormData["orderMeta"],
): PaymentFormData {
  const total = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const installmentAmount = Number((total / 4).toFixed(2));
  return {
    paymentMethod: form.paymentMethod,
    cardNumber: form.cardNumber.trim(),
    cardholderName: form.cardholderName.trim(),
    cvv: form.cvv.trim(),
    expiryMonth: form.expiryMonth.trim(),
    expiryYear: form.expiryYear.trim(),
    amount: total,
    currency: "SAR",
    orderType,
    orderMeta: orderMeta ?? null,
    installmentPlan:
      form.paymentMethod === "tamara"
        ? {
            provider: "tamara",
            totalInstallments: 4,
            installmentAmount,
            firstInstallmentDueNow: installmentAmount,
            fullAmount: total,
          }
        : null,
  };
}

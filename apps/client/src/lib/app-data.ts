import {
  STORAGE_KEYS,
  readJSON,
  readText,
  writeJSON,
  writeText,
} from "./storage.ts";
import { addOneYear } from "./format.ts";
import type {
  BookingFormData,
  HealthDeclaration,
  HealthMember,
  HealthQuote,
  InsurerOffer,
  MotorAppData,
  OfferOption,
  SelectedInsurance,
} from "./types";

export const NO_CLAIMS_DISCOUNT = 0.2;
export const VAT_RATE = 0.15;
export const INVOICE_SNAPSHOT_KEY = "invoiceValuesSnapshot:v1";

export interface PriceBreakdown {
  basicPremium: number;
  addOns: number;
  discount: number;
  subtotal: number;
  vat: number;
}

export interface OrderSummary {
  kind: "motor" | "health" | "booking";
  isHealthFlow: boolean;
  totalPrice: number;
  totalWithoutVat: number;
  vatAmount: number;
  vatRate: number;
  companyName: string;
  companyLogo: string;
  companyBasePrice: number;
  productTitle: string;
  insuranceType: string;
  selectedInsurance: SelectedInsurance | null;
  healthQuote: HealthQuote | null;
  selectedOptions: OfferOption[];
  insuranceStartDate: string;
  insuranceEndDate: string;
  carValue: number;
  breakdown: PriceBreakdown;
  serviceName?: string;
  bookingData?: Partial<BookingFormData> | null;
}

export function getMotorAppData(): MotorAppData | null {
  const data = readJSON<MotorAppData | null>(STORAGE_KEYS.motorAppData, null);
  if (!data || typeof data !== "object") return null;
  return data;
}

export function saveMotorAppData(data: MotorAppData): void {
  writeJSON(STORAGE_KEYS.motorAppData, data);
}

export function isValidMotorAppData(data: MotorAppData | null | undefined): data is MotorAppData {
  if (!data) return false;
  const step = data.trackingData?.step;
  // The first form writes "insurance_form_submitted"; the details step updates
  // trackingData to "insurance_details_submitted". Both are valid states for the
  // service/checkout/ordering pages, otherwise the legitimate details -> offers
  // transition is rejected and redirected home.
  return (
    data.firstInsuranceFormCompleted === true &&
    (step === "insurance_form_submitted" || step === "insurance_details_submitted")
  );
}

export function getSelectedInsurance(): SelectedInsurance | null {
  const data = readJSON<SelectedInsurance | null>(STORAGE_KEYS.selectedInsurance, null);
  if (!data || typeof data !== "object" || !data.company) return null;
  return data;
}

export function saveSelectedInsurance(value: SelectedInsurance): void {
  writeJSON(STORAGE_KEYS.selectedInsurance, value);
  writeText(STORAGE_KEYS.selectedInsuranceSavedAt, String(Date.now()));
}

export function getHealthQuote(): HealthQuote | null {
  const data = readJSON<HealthQuote | null>(STORAGE_KEYS.healthSelectedQuote, null);
  if (!data || typeof data !== "object") return null;
  return data;
}

export function saveHealthQuote(quote: HealthQuote): void {
  writeJSON(STORAGE_KEYS.healthSelectedQuote, quote);
  writeText(STORAGE_KEYS.healthSelectedQuoteSavedAt, String(Date.now()));
}

export function getHealthStep1(): Record<string, unknown> | null {
  return readJSON<Record<string, unknown> | null>(STORAGE_KEYS.healthStep1, null);
}

export function getHealthMembers(): HealthMember[] {
  const members = readJSON<HealthMember[]>(STORAGE_KEYS.healthMembers, []);
  return Array.isArray(members) ? members : [];
}

export function getHealthDeclarations(): Record<string, HealthDeclaration> {
  const declarations = readJSON<Record<string, HealthDeclaration> | HealthDeclaration[]>(STORAGE_KEYS.healthDeclarations, {});
  if (Array.isArray(declarations)) {
    return Object.fromEntries(declarations.map((item) => [item.idNumber, item]));
  }
  return declarations && typeof declarations === "object" ? declarations : {};
}

export function getBookingData(): Partial<BookingFormData> | null {
  return readJSON<Partial<BookingFormData> | null>(STORAGE_KEYS.bookingData, null);
}

export function saveBookingData(data: Partial<BookingFormData>): void {
  writeJSON(STORAGE_KEYS.bookingData, data);
}

function computeBreakdownFromInsurance(insurance: SelectedInsurance, totalOverride?: number): PriceBreakdown {
  const addOns = (insurance.selectedOptions ?? []).reduce((sum, option) => sum + Number(option.price || 0), 0);
  const total = Number.isFinite(totalOverride) && (totalOverride ?? 0) > 0 ? Number(totalOverride) : Number(insurance.totalPrice || 0);
  const subtotal = total > 0 ? total / (1 + VAT_RATE) : 0;
  const basePrice = Number(insurance.company?.basePrice);
  let basicPremium = Number.isFinite(basePrice) && basePrice > 0 ? basePrice : 0;
  if (!basicPremium && subtotal > 0) {
    basicPremium = Math.max(0, (subtotal - addOns) / (1 - NO_CLAIMS_DISCOUNT));
  }
  // When company.basePrice equals total price (reference stores offer price after options
  // in some flows), treat the selected option add-ons separately.
  if (basicPremium > 0 && Math.abs(basicPremium + addOns - subtotal) < 1) {
    basicPremium = Math.max(0, subtotal - addOns);
  }
  const discount = basicPremium * NO_CLAIMS_DISCOUNT;
  return {
    basicPremium,
    addOns,
    discount,
    subtotal,
    vat: subtotal * VAT_RATE,
  };
}

function buildLegacyBreakdown(total: number, priceFromStorage?: number, taxFromStorage?: number): PriceBreakdown {
  const subtotal = Number.isFinite(priceFromStorage) && (priceFromStorage ?? 0) > 0 ? Number(priceFromStorage) : total / (1 + VAT_RATE);
  const vat = Number.isFinite(taxFromStorage) && (taxFromStorage ?? 0) > 0 ? Number(taxFromStorage) : total - subtotal;
  const basicPremium = subtotal / (1 - NO_CLAIMS_DISCOUNT) > 0 ? subtotal / (1 - NO_CLAIMS_DISCOUNT) : subtotal;
  return {
    basicPremium,
    addOns: 0,
    discount: basicPremium * NO_CLAIMS_DISCOUNT,
    subtotal,
    vat,
  };
}

export function readInvoiceSnapshot(): Record<string, unknown> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(INVOICE_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function saveInvoiceSnapshot(value: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  try {
    const total = Number(value.totalpricebo || 0);
    if (!Number.isFinite(total) || total <= 0) return;
    window.sessionStorage.setItem(INVOICE_SNAPSHOT_KEY, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

function timestampOf(key: string): number {
  const raw = readText(key);
  if (!raw) return 0;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0) return num;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getOrderSummary(): OrderSummary | null {
  const motorApp = getMotorAppData();
  const selectedInsurance = getSelectedInsurance();
  const healthQuote = getHealthQuote();

  const insuranceSaved = timestampOf(STORAGE_KEYS.selectedInsuranceSavedAt);
  const healthSaved = timestampOf(STORAGE_KEYS.healthSelectedQuoteSavedAt);
  const primary: "motor" | "health" | "legacy" =
    selectedInsurance && healthQuote
      ? (!insuranceSaved && !healthSaved) || insuranceSaved >= healthSaved
        ? "motor"
        : "health"
      : selectedInsurance
        ? "motor"
        : healthQuote
          ? "health"
          : "legacy";

  const startDate = motorApp?.InsuranceStartDate || "";
  const endDate = motorApp?.InsuranceEndDate || (startDate ? addOneYear(startDate) : "");

  if (primary === "health" && healthQuote) {
    const base = Number(healthQuote.totalWithoutVat || 0);
    const rate = Number.isFinite(Number(healthQuote.vatRate)) ? Number(healthQuote.vatRate) : VAT_RATE;
    const vat = base * rate;
    const total = base + vat;
    const breakdown: PriceBreakdown = {
      basicPremium: base,
      addOns: 0,
      discount: 0,
      subtotal: base,
      vat,
    };
    const summary: OrderSummary = {
      kind: "health",
      isHealthFlow: true,
      totalPrice: total,
      totalWithoutVat: base,
      vatAmount: vat,
      vatRate: rate,
      companyName: healthQuote.companyName || "غير محدد",
      companyLogo: healthQuote.companyLogo || "",
      companyBasePrice: base,
      productTitle: healthQuote.productTitle || "التأمين الطبي",
      insuranceType: "health",
      selectedInsurance: null,
      healthQuote,
      selectedOptions: [],
      insuranceStartDate: startDate,
      insuranceEndDate: endDate,
      carValue: 0,
      breakdown,
    };
    saveInvoiceSnapshot({
      selectedInsurance: null,
      totalpricebo: total.toFixed(2),
      price: base.toFixed(2),
      pricetax: vat.toFixed(2),
      isHealthFlow: true,
      healthQuote,
      insuranceStartDate: startDate,
      insuranceEndDate: endDate,
    });
    return summary;
  }

  if (primary === "motor" && selectedInsurance) {
    const total = Number(selectedInsurance.totalPrice || 0);
    if (!Number.isFinite(total) || total <= 0) return null;
    const withoutVat = total / (1 + VAT_RATE);
    const vat = total - withoutVat;
    const breakdown = computeBreakdownFromInsurance(selectedInsurance, total);
    // Align breakdown subtotal/VAT with the 15% inclusive model used by the payment page.
    const alignedBreakdown: PriceBreakdown = {
      ...breakdown,
      subtotal: withoutVat,
      vat,
    };
    const summary: OrderSummary = {
      kind: "motor",
      isHealthFlow: false,
      totalPrice: total,
      totalWithoutVat: withoutVat,
      vatAmount: vat,
      vatRate: VAT_RATE,
      companyName: selectedInsurance.company?.compname || "غير محدد",
      companyLogo: selectedInsurance.company?.logo || "",
      companyBasePrice: Number(selectedInsurance.company?.basePrice || 0),
      productTitle: selectedInsurance.productTitle || productTitleForType(selectedInsurance.insuranceType),
      insuranceType: selectedInsurance.insuranceType || "thirdparty",
      selectedInsurance,
      healthQuote: null,
      selectedOptions: selectedInsurance.selectedOptions ?? [],
      insuranceStartDate: startDate,
      insuranceEndDate: endDate,
      carValue: Number(selectedInsurance.carValue || motorApp?.EstimatedValue || 0),
      breakdown: alignedBreakdown,
    };
    saveInvoiceSnapshot({
      selectedInsurance,
      totalpricebo: total.toFixed(2),
      price: withoutVat.toFixed(2),
      pricetax: vat.toFixed(2),
      isHealthFlow: false,
      healthQuote: null,
      insuranceStartDate: startDate,
      insuranceEndDate: endDate,
    });
    return summary;
  }

  // Legacy booking / invoice values (reference totalpricebo/price/pricetax)
  const totalRaw = readText("totalpricebo");
  const priceRaw = readText("price");
  const taxRaw = readText("pricetax");
  const total = Number(totalRaw?.replace(/"/g, "") || 0);
  if (!Number.isFinite(total) || total <= 0) return null;
  const priceNum = Number(priceRaw?.replace(/"/g, "") || 0);
  const taxNum = Number(taxRaw?.replace(/"/g, "") || 0);
  const snapshot = readInvoiceSnapshot();
  const legacyInsurance = (snapshot?.selectedInsurance as SelectedInsurance | null) ?? null;
  const legacyHealth = (snapshot?.healthQuote as HealthQuote | null) ?? null;
  const breakdown = buildLegacyBreakdown(total, priceNum || undefined, taxNum || undefined);
  const withoutVat = priceNum > 0 ? priceNum : breakdown.subtotal;
  const vat = taxNum > 0 ? taxNum : breakdown.vat;
  const booking = getBookingData();
  const serviceName = String(
    (snapshot?.serviceName as string | undefined) ||
      (snapshot?.productTitle as string | undefined) ||
      (booking?.serviceType as string | undefined) ||
      "خدمة الفحص الفني الدوري",
  );
  return {
    kind: "booking",
    isHealthFlow: false,
    totalPrice: total,
    totalWithoutVat: withoutVat,
    vatAmount: vat,
    vatRate: VAT_RATE,
    companyName: String((snapshot?.companyName as string | undefined) || "تأميني"),
    companyLogo: String((snapshot?.companyLogo as string | undefined) || ""),
    companyBasePrice: breakdown.basicPremium,
    productTitle: serviceName,
    insuranceType: "booking",
    selectedInsurance: legacyInsurance,
    healthQuote: legacyHealth,
    selectedOptions: legacyInsurance?.selectedOptions ?? [],
    insuranceStartDate: motorApp?.InsuranceStartDate || "",
    insuranceEndDate: motorApp?.InsuranceEndDate || "",
    carValue: Number(motorApp?.EstimatedValue || 0),
    breakdown,
    serviceName,
    bookingData: booking,
  };
}

export function productTitleForType(type: string | undefined): string {
  switch (type) {
    case "comprehensive":
      return "التأمين الشامل";
    case "thirdparty":
      return "التأمين ضد الغير";
    case "plus":
      return "ضد الغير بلس";
    case "health":
      return "التأمين الطبي";
    default:
      return "تأمين المركبات";
  }
}

export function insuranceTypeLabel(type: string | undefined): string {
  switch (type) {
    case "comprehensive":
      return "شامل";
    case "thirdparty":
      return "ضد الغير";
    case "plus":
      return "تأمين بلس";
    case "health":
      return "صحي";
    default:
      return type || "";
  }
}

export function buildSelectedInsurance(
  offer: InsurerOffer,
  computedPrice: number,
  selectedOptions: OfferOption[],
  carValue: number,
  insuranceType: SelectedInsurance["insuranceType"],
): SelectedInsurance {
  return {
    company: {
      compname: offer.compname,
      logo: offer.logo,
      basePrice: computedPrice,
    },
    selectedOptions,
    totalPrice: computedPrice,
    carValue,
    insuranceType,
    timestamp: new Date().toISOString(),
    productTitle: productTitleForType(insuranceType),
  };
}

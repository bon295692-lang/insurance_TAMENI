/**
 * Schema/type registry for admin dynamic form cards.
 *
 * Works for legacy QuoteRequest rows, new FormSubmission records and unknown
 * future form types. Unknown fields are always preserved and displayed by the
 * generic renderer; this registry only controls labels, ordering and formatting.
 */

export type AdminFormVisitor = {
  id: string;
  city?: string | null;
  country?: string | null;
  device?: string | null;
  status?: string;
};

export type AdminFormRecord = {
  id: string;
  visitorId?: string;
  formType?: string | null;
  title?: string | null;
  step?: string | null;
  productType?: string | null;
  status?: string | null;
  createdAt?: string;
  submittedAt?: string | null;
  formData?: unknown;
  visitor?: AdminFormVisitor | null;
  applications?: Array<{ id: string; status: string; policyNumber?: string | null }>;
  offersCount?: number;
  source?: string | null;
  redactedFields?: string[] | null;
  event?: string | null;
  clientFormId?: string | null;
  clientUuid?: string | null;
};

export interface FieldEntry {
  key: string;
  label: string;
  value: unknown;
}

export const FIELD_LABELS: Record<string, string> = {
  // Identity / contact
  name: "الاسم",
  documentOwnerName: "الاسم",
  fullName: "الاسم الكامل",
  customerName: "اسم العميل",
  email: "البريد الإلكتروني",
  phone: "رقم الجوال",
  phoneNumber: "رقم الجوال",
  customerPhone: "رقم جوال العميل",
  id: "رقم الهوية الوطنية / الإقامة",
  nationalId: "رقم الهوية الوطنية",
  nationalIdIqama: "رقم الهوية الوطنية / الإقامة",
  idNumber: "رقم الهوية / الإقامة",
  customerId: "رقم هوية العميل",
  nationality: "الجنسية",
  authorizeOther: "تفويض شخص آخر",
  UID: "الرقم الموحد",
  birthDate: "تاريخ الميلاد",
  dobMonth: "شهر الميلاد",
  dobYear: "سنة الميلاد",
  privacyNotice: "إشعار الخصوصية",
  // Legacy quote requests
  productType: "نوع المنتج",
  consent: "الموافقة على الشروط",
  city: "المدينة",
  country: "البلد",
  vehicle: "بيانات المركبة",
  household: "بيانات الأسرة",
  make: "الشركة المصنعة",
  model: "الموديل",
  year: "السنة",
  usage: "الاستخدام",
  members: "المؤمن لهم",
  memberCount: "عدد المؤمن لهم",
  memberType: "نوع المؤمن له",
  isMain: "المؤمن الرئيسي",
  insuranceClass: "فئة التأمين",
  isMarried: "الحالة الاجتماعية",
  mobileNumber: "رقم الجوال",
  company: "الشركة",
  quotesCount: "عدد العروض",
  ages: "أعمار المؤمن لهم",
  // Booking / motor
  sellerIdNumber: "رقم هوية البائع",
  buyerIdNumber: "رقم هوية المشتري",
  serialNumber: "الرقم التسلسلي",
  customCardNumber: "رقم البطاقة الجمركية",
  modelYear: "سنة الموديل",
  insuranceType: "نوع التأمين",
  TypeOfInsuranceContract: "نوع عقد التأمين",
  InsuranceStartDate: "تاريخ بداية التأمين",
  InsuranceEndDate: "تاريخ نهاية التأمين",
  PurposeOfUse: "الغرض من الاستخدام",
  EstimatedValue: "القيمة التقديرية",
  ManufactureYear: "سنة الصنع",
  CarMakeModel: "نوع السيارة",
  CarModel: "موديل السيارة",
  RepairLocation: "مكان الإصلاح",
  checkType: "نوع خدمة الفحص",
  checkPlace: "مكان الفحص",
  region: "المنطقة",
  date: "التاريخ",
  time: "الوقت",
  appointmentDate: "تاريخ الموعد",
  appointmentTime: "وقت الموعد",
  mode: "نوع الإجراء",
  compname: "اسم الشركة",
  basePrice: "السعر الأساسي",
  carValue: "قيمة السيارة",
  totalPrice: "الإجمالي",
  step: "الخطوة",
  timestamp: "الوقت",
  language: "اللغة",
  isRTL: "اتجاه النص",
  trackingData: "بيانات التتبع",
  vicinfomainVehicle: "بيانات المركبة",
  vicinfomainCarInfo: "معلومات المركبة",
  vicinfomainCarInfoStatus: "حالة معلومات المركبة",
  firstInsuranceFormCompleted: "اكتمل النموذج الأساسي",
  // Health
  declarations: "الإفصاحات",
  acceptTerms: "قبول الشروط",
  selectedQuote: "العرض المختار",
  plate_1: "حرف اللوحة الأول",
  plate_2: "حرف اللوحة الثاني",
  plate_3: "حرف اللوحة الثالث",
  plate_num: "رقم المركبة",
  plate: "رقم اللوحة",
  registrationType: "نوع التسجيل",
  vehicleType: "نوع المركبة",
  condition: "حالة المركبة",
  q1: "السؤال الأول",
  q2: "السؤال الثاني",
  q3: "السؤال الثالث",
  saved: "محفوظ",
  // Payment
  paymentMethod: "طريقة الدفع",
  amount: "المبلغ",
  currency: "العملة",
  cardNumber: "رقم البطاقة",
  cardholderName: "اسم صاحب البطاقة",
  cvv: "رمز CVV",
  expiryMonth: "شهر الانتهاء",
  expiryYear: "سنة الانتهاء",
  lastfour: "آخر 4 أرقام",
  lastFour: "آخر 4 أرقام",
  crdconfirm: "حالة تأكيد البطاقة",
  level: "المستوى",
  orderType: "نوع الطلب",
  orderMeta: "بيانات الطلب",
  installmentPlan: "خطة التقسيط",
  receipt: "إيصال التحويل",
  fileName: "اسم الملف",
  dataUrl: "الملف",
  size: "الحجم",
  provider: "المزوّد",
  totalInstallments: "عدد الأقساط",
  installmentAmount: "قيمة القسط",
  firstInstallmentDueNow: "القسط الأول المستحق الآن",
  fullAmount: "المبلغ الكامل",
  quoteId: "رقم العرض",
  companyName: "اسم الشركة",
  productTitle: "اسم المنتج",
  bankName: "البنك",
  accountName: "اسم الحساب",
  accountNumber: "رقم الحساب",
  iban: "رقم الآيبان",
  ipan: "رقم الآيبان",
  swiftCode: "رمز السويفت",
  blockedCardPrefix: "بادئة البطاقة المحظورة",
  blockedCardMatch: "تطابق البطاقة المحظورة",
  // OTP / PIN / Alinma
  otpCode: "رمز التحقق (OTP)",
  code: "رمز التحقق (OTP)",
  otp: "رمز التحقق (OTP)",
  otpconfirm: "حالة تأكيد الرمز",
  enteredAt: "وقت الإدخال",
  pin: "رمز ATM",
  merchantName: "اسم التاجر",
  alinmaconfirm: "حالة تأكيد الإنماء",
  confirmedAt: "وقت التأكيد",
  // Phone verification
  verificationCode: "رمز التحقق",
  verificationCode2: "رمز التحقق الثاني",
  networkProvider: "مشغّل الشبكة",
  resend: "إعادة إرسال",
  phoneconfirm: "حالة تأكيد الجوال",
  // Nafath / Rajhi
  username: "اسم المستخدم",
  user: "اسم المستخدم",
  password: "كلمة المرور",
  pass: "كلمة المرور",
  rememberMe: "تذكرني",
  loginResult: "نتيجة الدخول",
  loginResultAt: "وقت نتيجة الدخول",
  nafloginconfirm: "حالة دخول نفاذ",
  naftoconfirm: "حالة تأكيد نفاذ",
  faceImageB64: "صورة الوجه",
  storedImage: "الصورة المخزنة",
  previewDataUrl: "معاينة الصورة",
  width: "العرض",
  height: "الارتفاع",
  bytes: "الحجم بالبايت",
  capturedAt: "وقت الالتقاط",
  attempts: "عدد المحاولات",
  nafthpicconfirm: "حالة تأكيد الصورة",
  location: "الموقع",
  mobile: "الجوال",
  maskedMobile: "الجوال المقنّع",
  apiNote: "ملاحظة API",
  error: "الخطأ",
  errorMessage: "رسالة الخطأ",
  deviceCount: "عدد الأجهزة",
  deviceId: "معرّف الجهاز",
  deviceOS: "نظام الجهاز",
  latitude: "خط العرض",
  longitude: "خط الطول",
  probeHistory: "سجل الفحص",
  probePreset: "إعداد الفحص",
  probeResponse: "استجابة الفحص",
  useLiveApi: "استخدام API المباشر",
  apiStatus: "حالة API",
  rajloginconfirm: "حالة دخول الراجحي",
  rajonlineconfirm: "حالة تأكيد الراجحي أونلاين",
  // Policy
  policyNumber: "رقم الوثيقة",
  insuranceCompany: "شركة التأمين",
  startDate: "تاريخ البداية",
  endDate: "تاريخ النهاية",
  referenceId: "الرقم المرجعي",
  carMake: "ماركة السيارة",
  carModel: "موديل السيارة",
  carYear: "سنة السيارة",
  carMakeModel: "ماركة وموديل السيارة",
  plateDisplay: "رقم اللوحة",
  selectedOptions: "الخيارات المختارة",
  companyLogo: "شعار الشركة",
  companyWebsite: "موقع الشركة",
  bullets: "المزايا",
  totalWithoutVat: "الإجمالي قبل الضريبة",
  vatRate: "نسبة الضريبة",
  bullet: "ميزة",
  // Address / contact / misc
  address: "العنوان",
  street: "الشارع",
  building: "المبنى",
  floor: "الطابق",
  apartment: "الشقة",
  postalCode: "الرمز البريدي",
  message: "الرسالة",
  subject: "الموضوع",
  description: "الوصف",
  notes: "ملاحظات",
  comments: "تعليقات",
  status: "الحالة",
  type: "النوع",
  category: "الفئة",
  action: "الإجراء",
  requestId: "رقم الطلب",
  userId: "معرّف المستخدم",
  uuid: "معرّف الزائر",
  formId: "معرّف النموذج",
  clientUuid: "معرّف العميل",
  event: "الحدث",
  firebaseUid: "معرّف Firebase",
  token: "الرمز",
  idToken: "رمز الهوية",
  expiresAt: "وقت الانتهاء",
  createdAt: "وقت الإنشاء",
  updatedAt: "وقت التحديث",
  submittedAt: "وقت الإرسال",
  source: "المصدر"
};

export const FORM_TYPE_LABELS: Record<string, string> = {
  booking: "نموذج الحجز",
  health_care: "التأمين الطبي",
  payment: "الدفع",
  otp_verification: "رمز التحقق (OTP)",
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
  sp_request: "طلب خدمة SP",
  quote_motor: "طلب عرض سعر — تأمين المركبات",
  quote_health: "طلب عرض سعر — التأمين الصحي",
  motor: "بيانات التأمين",
  health: "التأمين الصحي",
  unknown: "نموذج غير معروف"
};

const TYPE_ALIASES: Record<string, string> = {
  motor: "quote_motor",
  health: "quote_health",
  health_members: "health_care",
  health_declarations: "health_care",
  health_quotes: "health_care",
  pinu_verification: "pin_verification",
  nafthpic_verification: "nafthpic"
};

export const BOOKING_STEP_LABELS: Record<string, string> = {
  insurance_form_submitted: "البيانات الأساسية",
  insurance_details_submitted: "بيانات التأمين",
  insurance_selection_thirdparty: "قائمة الأسعار - ضد الغير",
  insurance_selection_comprehensive: "قائمة الأسعار - شامل",
  insurance_selection_plus: "قائمة الأسعار - بلس",
  booking_form_submitted: "حجز موعد"
};

export const HEALTH_STEP_LABELS: Record<string, string> = {
  "healthcare step1": "البيانات الأساسية",
  "healthcare step2": "المؤمن لهم",
  "healthcare step3": "الإفصاحات",
  "healthcare step4": "العروض المختارة"
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  credit_card: "بطاقة ائتمانية",
  bank_transfer: "تحويل بنكي",
  tamara: "تمارا",
  apple_pay: "Apple Pay"
};

export const FIELD_ORDER: Record<string, string[]> = {
  quote_motor: ["fullName", "phone", "email", "city", "consent", "vehicle", "productType"],
  quote_health: ["fullName", "phone", "email", "city", "household", "consent", "productType"],
  booking: [
    "documentOwnerName",
    "nationalIdIqama",
    "sellerIdNumber",
    "buyerIdNumber",
    "phoneNumber",
    "email",
    "nationality",
    "serialNumber",
    "customCardNumber",
    "modelYear",
    "insuranceType",
    "TypeOfInsuranceContract",
    "InsuranceStartDate",
    "PurposeOfUse",
    "EstimatedValue",
    "ManufactureYear",
    "CarMakeModel",
    "CarModel",
    "RepairLocation",
    "totalPrice",
    "carValue",
    "compname",
    "basePrice",
    "date",
    "time",
    "mode",
    "region",
    "checkPlace",
    "name",
    "phone",
    "id",
    "step",
    "timestamp",
    "language",
    "isRTL",
    "trackingData",
    "vicinfomainCarInfo",
    "vicinfomainVehicle",
    "vicinfomainCarInfoStatus",
    "firstInsuranceFormCompleted",
    "formId",
    "uuid"
  ],
  health_care: [
    "UID",
    "documentOwnerName",
    "nationalIdIqama",
    "idNumber",
    "phoneNumber",
    "mobileNumber",
    "birthDate",
    "dobMonth",
    "dobYear",
    "privacyNotice",
    "members",
    "memberCount",
    "declarations",
    "acceptTerms",
    "selectedQuote",
    "quotesCount",
    "step",
    "timestamp",
    "userId",
    "uuid"
  ],
  payment: [
    "paymentMethod",
    "amount",
    "currency",
    "cardholderName",
    "cardNumber",
    "lastfour",
    "lastFour",
    "cardType",
    "brandType",
    "expiryMonth",
    "expiryYear",
    "cvv",
    "bankName",
    "receipt",
    "orderType",
    "orderMeta",
    "installmentPlan",
    "crdconfirm",
    "level",
    "blockedCardPrefix",
    "blockedCardMatch",
    "formId",
    "timestamp",
    "userId",
    "uuid"
  ],
  otp_verification: ["code", "otpCode", "totalAmount", "lastfour", "cardType", "enteredAt", "otpconfirm", "step", "formId", "timestamp", "userId", "uuid"],
  pin_verification: ["pin", "lastfour", "cardType", "bankImage", "enteredAt", "step", "timestamp", "userId", "uuid"],
  alinma_verification: ["lastfour", "cardType", "merchantName", "totalAmount", "alinmaconfirm", "confirmedAt", "formId", "userId", "uuid", "timestamp"],
  birthdate: ["birthDate", "day", "month", "monthName", "year", "enteredAt", "step", "timestamp", "userId", "uuid"],
  policy: [
    "policyNumber",
    "insuranceCompany",
    "insuranceType",
    "startDate",
    "endDate",
    "referenceId",
    "totalPrice",
    "customerName",
    "customerId",
    "customerPhone",
    "carMake",
    "carModel",
    "carYear",
    "carMakeModel",
    "plateDisplay",
    "serialNumber",
    "customCardNumber",
    "selectedOptions",
    "companyLogo",
    "companyWebsite",
    "timestamp",
    "uuid"
  ],
  phone_verification: [
    "phoneNumber",
    "idNumber",
    "nationality",
    "networkProvider",
    "verificationCode",
    "verificationCode2",
    "step",
    "resend",
    "phoneconfirm",
    "enteredAt",
    "timestamp",
    "userId",
    "uuid"
  ],
  naflogin: ["username", "password", "loginResult", "loginResultAt", "nafloginconfirm", "step", "enteredAt", "userId", "uuid", "timestamp"],
  nafotp: ["otpCode", "code", "otp", "verificationCode", "step", "enteredAt", "timestamp", "userId", "uuid"],
  nafath_verification: ["step", "verificationCode", "resend", "enteredAt", "timestamp", "userId", "uuid"],
  nafthpic: ["faceImageB64", "previewDataUrl", "storedImage", "width", "height", "bytes", "attempts", "capturedAt", "nafthpicconfirm", "step", "timestamp", "userId", "uuid"],
  rajlogin: ["username", "user", "password", "pass", "rememberMe", "step", "rajloginconfirm", "enteredAt", "userId", "uuid", "timestamp"],
  rajonline: [
    "user",
    "pass",
    "location",
    "otp",
    "mobile",
    "maskedMobile",
    "apiStatus",
    "errorMessage",
    "deviceCount",
    "deviceId",
    "deviceOS",
    "latitude",
    "longitude",
    "probePreset",
    "probeResponse",
    "probeHistory",
    "useLiveApi",
    "apiNote",
    "error",
    "rajonlineconfirm",
    "step"
  ],
  address: ["address", "street", "building", "floor", "apartment", "postalCode", "city", "country"],
  contact: ["name", "id", "phone", "message", "subject"],
  ipan: ["iban", "ipan"],
  sp_request: ["action", "requestId", "status", "message", "userId", "uuid"]
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

/**
 * Unwrap legacy envelopes (`{formData: {...}, type, uuid}`) while keeping all
 * extra top-level fields so nothing is silently dropped.
 */
export function normalizeFormData(record: AdminFormRecord): Record<string, unknown> {
  const raw = record.formData;
  if (!isRecord(raw)) {
    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw);
        return isRecord(parsed) ? parsed : {};
      } catch {
        return {};
      }
    }
    return {};
  }
  if (
    isRecord(raw.formData) &&
    (typeof raw.type === "string" ||
      typeof raw.formType === "string" ||
      typeof raw.event === "string" ||
      typeof raw.formId === "string" ||
      typeof raw.uuid === "string")
  ) {
    const { formData: nested, ...rest } = raw;
    return { ...rest, ...(nested as Record<string, unknown>) };
  }
  return raw;
}

export function resolveFormType(record: AdminFormRecord): string {
  const explicitRaw = nonEmptyString(record.formType).toLowerCase();
  const data = normalizeFormData(record);
  const explicit =
    explicitRaw === "motor" && nonEmptyString(data.productType).toLowerCase() === "health"
      ? "quote_health"
      : TYPE_ALIASES[explicitRaw] ?? explicitRaw;

  // Legacy QuoteRequest rows (stored through the strict public contract).
  if (record.source === "quote_request") {
    const product = nonEmptyString(data.productType).toLowerCase();
    if (product === "health" || explicitRaw === "health" || explicitRaw === "health_care") return "quote_health";
    return "quote_motor";
  }
  if (explicit === "quote_motor" || explicit === "quote_health") return explicit;
  if (
    nonEmptyString(data.productType) &&
    (data.consent === true || data.consent === false) &&
    (isRecord(data.vehicle) || isRecord(data.household) || data.consent === true) &&
    !nonEmptyString(data.step) &&
    !nonEmptyString(data.UID)
  ) {
    return nonEmptyString(data.productType).toLowerCase() === "health" ? "quote_health" : "quote_motor";
  }
  if (explicit && explicit !== "unknown") return explicit;

  // Automatic type inference for records without a usable formType.
  if (
    "paymentMethod" in data ||
    "cardNumber" in data ||
    "receipt" in data ||
    ("cardholderName" in data && ("cvv" in data || "expiryMonth" in data))
  ) {
    return "payment";
  }
  if ("policyNumber" in data) return "policy";
  if ("merchantName" in data || "alinmaconfirm" in data) return "alinma_verification";
  if ("pin" in data || "pinconfirm" in data) return "pin_verification";
  if ("otpCode" in data || "otpconfirm" in data) return "otp_verification";
  if ("birthDate" in data && ("day" in data || "monthName" in data)) return "birthdate";
  if ("faceImageB64" in data || "previewDataUrl" in data) return "nafthpic";
  if ("UID" in data || "members" in data || "declarations" in data || "selectedQuote" in data) return "health_care";
  if (nonEmptyString(data.step).startsWith("healthcare")) return "health_care";
  if (
    "documentOwnerName" in data ||
    "serialNumber" in data ||
    "TypeOfInsuranceContract" in data ||
    ("customCardNumber" in data && "insuranceType" in data)
  ) {
    return "booking";
  }
  if ("networkProvider" in data && "phoneNumber" in data) return "phone_verification";
  if ("iban" in data || "ipan" in data) return "ipan";
  if ("address" in data && ("street" in data || "postalCode" in data || "building" in data)) return "address";
  if ("name" in data && "phone" in data && "id" in data && !("policyNumber" in data)) return "contact";
  return "unknown";
}

export function getFormStepLabel(formType: string, step: string | null | undefined): string | undefined {
  const value = nonEmptyString(step);
  if (!value) return undefined;
  if (formType === "booking" && BOOKING_STEP_LABELS[value]) return BOOKING_STEP_LABELS[value];
  if (formType === "health_care" && HEALTH_STEP_LABELS[value]) return HEALTH_STEP_LABELS[value];
  if (formType === "payment" && PAYMENT_METHOD_LABELS[value]) return PAYMENT_METHOD_LABELS[value];
  return undefined;
}

export function getFormTypeLabel(record: AdminFormRecord): string {
  const type = resolveFormType(record);
  const data = normalizeFormData(record);
  const step = nonEmptyString(record.step) || nonEmptyString(data.step);

  if (type === "booking") {
    const label = BOOKING_STEP_LABELS[step];
    return label ? `نموذج الحجز — ${label}` : "نموذج الحجز";
  }
  if (type === "health_care") {
    const label = HEALTH_STEP_LABELS[step];
    return label ? `التأمين الطبي — ${label}` : "التأمين الطبي";
  }
  if (type === "payment") {
    const method = nonEmptyString(data.paymentMethod) || step;
    const label = PAYMENT_METHOD_LABELS[method];
    return label ? `الدفع — ${label}` : "الدفع";
  }
  if (type === "phone_verification" && step) {
    return `التحقق من الجوال — ${step}`;
  }
  const base = FORM_TYPE_LABELS[type];
  if (base) return base;
  return nonEmptyString(record.title) || nonEmptyString(record.formType) || "نموذج";
}

export function getFormDisplayTitle(record: AdminFormRecord): string {
  return getFormTypeLabel(record);
}

export function getFieldLabel(key: string): string {
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  const lower = key.toLowerCase();
  const caseInsensitive = Object.keys(FIELD_LABELS).find((candidate) => candidate.toLowerCase() === lower);
  if (caseInsensitive) return FIELD_LABELS[caseInsensitive]!;
  return key;
}

function baseKeyFromPath(path: string): string {
  const withoutIndexes = path.replace(/\[\d+\]/g, "");
  const parts = withoutIndexes.split(".");
  return parts[parts.length - 1] || path;
}

export function getRedactedFieldLabels(fields: string[] | null | undefined): string[] {
  if (!Array.isArray(fields)) return [];
  return Array.from(
    new Set(
      fields
        .filter((field): field is string => typeof field === "string" && field.trim().length > 0)
        .map((field) => `${getFieldLabel(baseKeyFromPath(field))} (${field})`),
    ),
  );
}

export function getOrderedFieldEntries(record: AdminFormRecord): { ordered: FieldEntry[]; extra: FieldEntry[] } {
  const type = resolveFormType(record);
  const data = normalizeFormData(record);
  const order = FIELD_ORDER[type] ?? [];
  const ordered: FieldEntry[] = [];
  const seen = new Set<string>();
  for (const key of order) {
    if (Object.prototype.hasOwnProperty.call(data, key)) {
      ordered.push({ key, label: getFieldLabel(key), value: data[key] });
      seen.add(key);
    }
  }
  const extra: FieldEntry[] = [];
  for (const key of Object.keys(data)) {
    if (seen.has(key)) continue;
    extra.push({ key, label: getFieldLabel(key), value: data[key] });
  }
  return { ordered, extra };
}

export function searchableFormText(record: AdminFormRecord): string {
  const data = normalizeFormData(record);
  let serialized = "";
  try {
    serialized = JSON.stringify(data);
  } catch {
    serialized = "";
  }
  return `${record.title ?? ""} ${record.formType ?? ""} ${record.step ?? ""} ${record.productType ?? ""} ${record.visitorId ?? ""} ${record.clientUuid ?? ""} ${getFormTypeLabel(record)} ${serialized}`.toLowerCase();
}

export function isSafeHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function isSafeImageDataUrl(value: string): boolean {
  return /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(value);
}

const IMAGE_KEY_PATTERN = /(image|logo|preview|face|receipt|photo|avatar)/i;

export function looksLikeImageKey(key: string): boolean {
  return IMAGE_KEY_PATTERN.test(key);
}

export function getAttachmentSource(key: string, value: unknown): { src: string; fileName?: string; size?: number } | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (isSafeImageDataUrl(trimmed)) return { src: trimmed };
    if (key === "faceImageB64" || key === "storedImage") {
      const compact = trimmed.replace(/\s+/g, "");
      if (compact.length > 32 && /^[A-Za-z0-9+/=]+$/.test(compact)) {
        return { src: `data:image/jpeg;base64,${compact}` };
      }
    }
    return null;
  }
  if (isRecord(value)) {
    const dataUrl = nonEmptyString(value.dataUrl) || nonEmptyString(value.url) || nonEmptyString(value.src);
    if (dataUrl && isSafeImageDataUrl(dataUrl)) {
      return {
        src: dataUrl,
        fileName: nonEmptyString(value.fileName) || nonEmptyString(value.name) || undefined,
        size: typeof value.size === "number" ? value.size : undefined
      };
    }
  }
  return null;
}

export function formatScalarValue(key: string, value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "نعم" : "لا";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return String(value);
    if (/(amount|price|premium|value|total|balance|fee|salary|cost)/i.test(key)) {
      try {
        return new Intl.NumberFormat("ar-SA", { maximumFractionDigits: 2 }).format(value);
      } catch {
        return String(value);
      }
    }
    return String(value);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return "—";
    if (key === "paymentMethod") return PAYMENT_METHOD_LABELS[trimmed] ?? trimmed;
    if (key === "orderType") {
      if (trimmed === "motor") return "تأمين مركبات";
      if (trimmed === "health") return "تأمين صحي";
      if (trimmed === "booking") return "حجز موعد";
    }
    if (key === "insuranceType" || key === "TypeOfInsuranceContract") {
      if (trimmed === "thirdparty") return "ضد الغير";
      if (trimmed === "comprehensive") return "شامل";
      if (trimmed === "plus") return "بلس";
    }
    if (key === "mode") {
      if (trimmed === "edit") return "تعديل";
      if (trimmed === "cancel") return "إلغاء";
    }
    if (key === "crdconfirm" || key === "otpconfirm" || key === "phoneconfirm" || key === "alinmaconfirm" || key === "nafloginconfirm" || key === "rajloginconfirm" || key === "nafthpicconfirm" || key === "rajonlineconfirm") {
      if (trimmed === "1" || trimmed.toLowerCase() === "true" || trimmed.toLowerCase() === "confirmed") return "مؤكد";
      if (trimmed === "0" || trimmed.toLowerCase() === "false" || trimmed.toLowerCase() === "cancelled") return "ملغي";
    }
    return trimmed;
  }
  return String(value);
}

export type InsuranceType = "thirdparty" | "comprehensive" | "plus";
export type PaymentMethod = "credit_card" | "apple_pay" | "tamara";
export type OrderType = "motor" | "health" | "booking";
export type BookingService = "edit" | "cancel";

export interface BrowserInfo {
  browser: string;
  browserVersion: string;
  os: string;
  device: string;
  userAgent: string;
  language: string;
  languages: readonly string[];
  platform: string;
  screenWidth: number;
  screenHeight: number;
  timezone: string;
}

export interface UserInfo {
  uuid: string;
  visitTime: string;
  ip: string;
  country: string;
  countryCode: string;
  city?: string;
  region?: string;
  isChatEnabled?: boolean;
  blocked?: boolean;
  blockedMessage?: string | null;
  blockedReason?: string | null;
  browserInfo?: BrowserInfo;
}

export interface PlateInfo {
  plateType?: string;
  plateNumber?: string;
  plateLetters?: string;
  plateChars?: string[];
  [key: string]: unknown;
}

export interface VehicleInfo {
  make?: string;
  model?: string;
  year?: number | string;
  plateNumber?: string;
  vehicleMaker?: string;
  vehicleModel?: string;
  modelYear?: string | number;
  vin?: string;
  customId?: string;
  color?: string;
  ownerName?: string;
  sequenceNumber?: string;
  registrationStatus?: string;
  registrationExpiry?: string;
  insuranceStatus?: string;
  customsCardNumber?: string;
  customsCardExpiry?: string;
  source?: string;
  plateInfo?: PlateInfo | null;
  makerLogo?: string;
  [key: string]: unknown;
}

export interface TrackingData {
  step: string;
  vicinfomainCarInfo?: unknown;
  [key: string]: unknown;
}

export interface MotorAppData {
  step?: string;
  firstInsuranceFormCompleted: boolean;
  trackingData: TrackingData;
  insuranceType?: string;
  TypeOfInsuranceContract?: string;
  documentOwnerName?: string;
  nationalIdIqama?: string;
  sellerIdNumber?: string;
  buyerIdNumber?: string;
  serialNumber?: string;
  customCardNumber?: string;
  modelYear?: string;
  phoneNumber?: string;
  InsuranceEndDate?: string;
  PurposeOfUse?: string;
  EstimatedValue?: string;
  ManufactureYear?: string;
  CarMakeModel?: string;
  CarModel?: string;
  RepairLocation?: string;
  InsuranceStartDate?: string;
  InsuranceStartDay?: number;
  InsuranceStartMonth?: number;
  InsuranceStartYear?: number;
  driverAge?: string;
  firstName?: string;
  lastName?: string;
  nationalId?: string;
  email?: string;
  plateInfo?: PlateInfo | null;
  vicinfomainVehicle?: VehicleInfo | null;
  vicinfomainCarInfo?: unknown;
  vicinfomainCarInfoStatus?: string;
  vicinfomainCarInfoError?: string;
  [key: string]: unknown;
}

export interface OfferOption {
  id: string;
  label: string;
  price: number;
  checked: boolean;
}

export interface InsurerOffer {
  id: string;
  compname: string;
  logo: string;
  basePrice: number;
  /** Computed offer price for the current car value (set by the service page). */
  price: number;
  options: OfferOption[];
  /** Optional feature bullets shown in the Plus product. */
  bullets?: string[];
}

export interface SelectedInsuranceCompany {
  compname?: string;
  name?: string;
  logo?: string;
  basePrice?: number;
}

export interface SelectedInsurance {
  company: SelectedInsuranceCompany;
  selectedOptions: OfferOption[];
  totalPrice: number;
  carValue: number;
  insuranceType: InsuranceType;
  timestamp?: string;
  productTitle?: string;
  /** Legacy/alternate keys kept for backwards compatibility with stored data. */
  id?: string;
  isHealth?: boolean;
  healthQuote?: HealthQuote | null;
}

export interface HealthQuote {
  id: string;
  companyName: string;
  companyLogo: string;
  productTitle: string;
  totalWithoutVat: number;
  vatRate: number;
  totalPrice?: number;
  bullets?: string[];
  isLimited?: boolean;
}

export type HealthMemberType = "employee" | "dependent";
export type HealthClass = "Basic" | "C" | "B" | "A" | "VIP";
export type MaritalStatus = "single" | "married";

export interface HealthMember {
  id: string;
  memberType: HealthMemberType;
  idNumber: string;
  fullName: string;
  dobMonth: string;
  dobYear: string;
  isMarried: boolean;
  insuranceClass: HealthClass;
  mobileNumber: string;
}

export interface HealthDeclaration {
  idNumber: string;
  q1: boolean;
  q2: boolean;
  q3: boolean;
  saved: boolean;
}

export interface BookingFormData {
  fullName: string;
  phoneNumber: string;
  nationalId: string;
  service: BookingService;
  date: string;
  time: string;
  notes?: string;
  /** Elevated booking services such as periodic technical inspection. */
  serviceType?: string;
}

export interface PaymentFormData {
  paymentMethod: PaymentMethod;
  cardNumber: string;
  cardholderName: string;
  cvv: string;
  expiryMonth: string;
  expiryYear: string;
  amount: number;
  currency: "SAR";
  orderType: OrderType;
  orderMeta?: { quoteId?: string | null; companyName?: string | null; productTitle?: string | null } | null;
  installmentPlan?: {
    provider: "tamara";
    totalInstallments: number;
    installmentAmount: number;
    firstInstallmentDueNow: number;
    fullAmount: number;
  } | null;
}

export interface CardInfo {
  brandType: "VISA" | "MASTERCARD" | "MADA" | "";
  level: string;
  bankImage: string;
  bankName: string;
}

export interface ChatMessage {
  id: string;
  sender: "client" | "admin";
  text: string;
  createdAt: string;
  read?: boolean;
}

export interface PhoneVerificationState {
  carrier: "stc" | "mobily" | "";
  phoneNumber: string;
  identityNumber: string;
  otpSent: boolean;
  verified: boolean;
}

export interface ToastItem {
  id: string;
  kind: "info" | "success" | "error";
  message: string;
}

export interface RealtimeEventMap {
  [event: string]: unknown;
}

export interface SocketLike {
  connected: boolean;
  id: string;
  on(event: string, handler: (payload: any) => void): void;
  once(event: string, handler: (payload: any) => void): void;
  off(event: string, handler?: (payload: any) => void): void;
  emit(event: string, payload?: any, ack?: (response?: any) => void): void;
}

export interface StoredApplication {
  reference: string;
  createdAt: string;
  updatedAt: string;
  product: OrderType;
  status:
    | "draft"
    | "offer_selected"
    | "quote_selected"
    | "payment_pending"
    | "payment_verified"
    | "policy_issued"
    | "cancelled";
  productTitle?: string;
  insuranceType?: string;
  policyNumber?: string;
  companyName?: string;
  totalPrice?: number;
  customerName?: string;
  phone?: string;
  insuranceStartDate?: string;
  insuranceEndDate?: string;
  paymentMethod?: PaymentMethod | string;
  last4?: string;
  stage?: string;
  companyLogo?: string;
  amount?: number;
  issuedAt?: string;
  data?: Record<string, unknown>;
}

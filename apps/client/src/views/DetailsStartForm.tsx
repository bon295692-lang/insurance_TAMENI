"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { HOME_INSURANCE_TYPES } from "@/lib/mock-data";
import { saveMotorAppData } from "@/lib/app-data";
import { STORAGE_KEYS, writeJSON, writeText } from "@/lib/storage";
import type { MotorAppData, VehicleInfo } from "@/lib/types";
import type { AliasKey } from "@/lib/routes";
import { RefreshCwIcon } from "@/components/ui/LucideIcons";
import { Modal } from "@/components/ui/Modal";
import { insuranceApi } from "@/lib/api/client";
import { vehicleFromInquiry } from "@/lib/vehicle";
import { captureFormSubmission } from "@/lib/form-submissions";

type InsuranceKind = "new" | "transfer" | "customcard";

interface WizardValues {
  sellerIdNumber: string;
  buyerIdNumber: string;
  nationalIdIqama: string;
  documentOwnerName: string;
  phoneNumber: string;
  serialNumber: string;
  verificationCode: string;
  modelYear: string;
  customCardNumber: string;
}

interface CaptchaState {
  sessionId: string;
  captchaUuid: string;
  imageDataUrl: string;
  hint: string;
  code: string;
  fallback: boolean;
}

const EMPTY_VALUES: WizardValues = {
  sellerIdNumber: "",
  buyerIdNumber: "",
  nationalIdIqama: "",
  documentOwnerName: "",
  phoneNumber: "",
  serialNumber: "",
  verificationCode: "",
  modelYear: "",
  customCardNumber: "",
};

/** Saudi ID checksum (validates the 10-digit Luhn-like pattern used by the reference). */
function isValidSaudiId(value: string): boolean {
  if (!/^\d{10}$/.test(value) || !/^[12]/.test(value)) return false;
  let total = 0;
  for (let i = 0; i < 10; i += 1) {
    let digit = Number(value[i]);
    if (i % 2 === 0) {
      digit *= 2;
      if (digit > 9) digit = Math.floor(digit / 10) + (digit % 10);
    }
    total += digit;
  }
  return total % 10 === 0;
}

function isValidSequenceNumber(value: string): boolean {
  const normalized = value.replace(/[\s\-_]/g, "").toUpperCase();
  if (normalized.length === 17) return /^[A-Z0-9]{17}$/.test(normalized);
  if (normalized.length >= 10 && normalized.length <= 20) return /^[A-Z0-9]+$/.test(normalized);
  if (normalized.length >= 8 && normalized.length <= 15) return /^\d+$/.test(normalized);
  return false;
}

function validateField(
  name: keyof WizardValues,
  value: string,
  kind: InsuranceKind,
  captchaContext?: { fallback: boolean; ready: boolean },
): string {
  const trimmed = value.trim();
  switch (name) {
    case "sellerIdNumber":
      if (!trimmed) return "يرجى إدخال رقم هوية البائع";
      if (!/^\d{10}$/.test(trimmed)) return "رقم الهوية يجب أن يكون 10 أرقام";
      if (!isValidSaudiId(trimmed)) return "رقم هوية البائع غير صحيح";
      return "";
    case "buyerIdNumber":
      if (!trimmed) return "يرجى إدخال رقم هوية المشتري";
      if (!/^\d{10}$/.test(trimmed)) return "رقم الهوية يجب أن يكون 10 أرقام";
      if (!isValidSaudiId(trimmed)) return "رقم هوية المشتري غير صحيح";
      return "";
    case "nationalIdIqama":
      if (!trimmed) return "يرجى إدخال رقم الهوية الوطنية أو الإقامة";
      if (!/^\d{10}$/.test(trimmed)) return "رقم الهوية/الإقامة يجب أن يكون 10 أرقام";
      if (!isValidSaudiId(trimmed)) return "رقم الهوية/الإقامة غير صحيح";
      return "";
    case "documentOwnerName":
      if (!trimmed) return "يرجى إدخال اسم صاحب المستند";
      if (trimmed.length < 12 || trimmed.length > 100) return "الرجاء أدخال الاسم كاملا";
      return "";
    case "phoneNumber":
      if (!trimmed) return "يرجى إدخال رقم الهاتف";
      if (!/^05\d{8}$/.test(trimmed)) return "رقم الهاتف غير صحيح. يجب أن يبدأ ب 05";
      return "";
    case "serialNumber":
      if (kind === "customcard") return "";
      if (!trimmed) return "يرجى إدخال الرقم التسلسلي";
      if (!isValidSequenceNumber(trimmed)) {
        return "الرقم التسلسلي غير صحيح. يجب أن يكون رقم تسلسلي سعودي صحيح";
      }
      return "";
    case "verificationCode": {
      if (!trimmed) return "يرجى إدخال رمز التحقق";
      const fallbackCaptcha = captchaContext?.fallback ?? kind === "customcard";
      if (fallbackCaptcha) {
        if (!/^\d{4}$/.test(trimmed)) return "رمز التحقق يجب أن يكون 4 أرقام";
        return "";
      }
      if (!/^\d{4,8}$/.test(trimmed)) return "رمز التحقق يجب أن يكون 4-8 أرقام";
      if (!captchaContext?.ready) return "رمز التحقق غير جاهز. يرجى تحديث الصورة.";
      return "";
    }
    case "modelYear":
      if (kind !== "customcard") return "";
      if (!trimmed) return "يرجى اختيار سنة الموديل";
      {
        const year = Number(trimmed);
        const maxYear = new Date().getFullYear() + 2;
        if (!Number.isFinite(year) || year < 2000 || year > maxYear) {
          return `سنة الموديل يجب أن تكون بين 2000 و ${maxYear}`;
        }
      }
      return "";
    case "customCardNumber":
      if (kind !== "customcard") return "";
      if (!trimmed) return "يرجى إدخال رقم البطاقة الجمركية";
      if (!/^\d{6,12}$/.test(trimmed)) return "رقم البطاقة الجمركية يجب أن يكون 6-12 رقم";
      return "";
    default:
      return "";
  }
}

function randomCaptcha(): string {
  const digits: number[] = [];
  for (let index = 0; index < 4; index += 1) {
    let digit: number;
    do {
      digit = Math.floor(Math.random() * 10);
    } while (index > 0 && digits[index - 1] === digit);
    digits.push(digit);
  }
  return digits.join("");
}

const CAPTCHA_COLORS = ["text-purple-600", "text-blue-600", "text-green-600", "text-red-500"];

function StartField({
  id,
  label,
  value,
  onChange,
  error,
  type = "text",
  inputMode,
  maxLength,
  icon,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: string;
  inputMode?: "numeric" | "tel" | "text";
  maxLength?: number;
  icon?: ReactNode;
}) {
  const invalid = Boolean(error);
  const filled = Boolean(value);
  return (
    <div
      className={`ins-field start-field relative${invalid ? " invalid" : ""}${filled ? " is-filled" : ""}`}
    >
      <label htmlFor={id} className="start-field-label">
        {label}
      </label>
      <div className={`start-field-box${invalid ? " invalid" : ""}`}>
        <input
          id={id}
          name={id}
          type={type}
          inputMode={inputMode}
          maxLength={maxLength}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
          autoComplete="off"
          placeholder=" "
          className="start-field-input"
        />
        {icon ? <div className="start-field-icon">{icon}</div> : null}
      </div>
      {invalid ? (
        <p id={`${id}-error`} className="start-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function StartSelectField({
  id,
  label,
  value,
  onChange,
  error,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  children: ReactNode;
}) {
  const invalid = Boolean(error);
  const filled = Boolean(value);
  return (
    <div
      className={`ins-field start-field relative${invalid ? " invalid" : ""}${filled ? " is-filled" : ""}`}
    >
      <label htmlFor={id} className="start-field-label">
        {label}
      </label>
      <div className={`start-field-box${invalid ? " invalid" : ""}`}>
        <select
          id={id}
          name={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
          className="start-field-input start-field-select"
        >
          {children}
        </select>
        <span className="start-field-icon start-field-icon--select" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M7 10l5 5 5-5z" />
          </svg>
        </span>
      </div>
      {invalid ? (
        <p id={`${id}-error`} className="start-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function DetailsStartForm({ alias }: { alias?: AliasKey }) {
  const { navigate, sendPageNavigation, showToast, t } = useApp();
  const initialKind: InsuranceKind =
    alias === "cartobuy" ? "transfer" : alias === "customcard" ? "customcard" : "new";
  const [kind, setKind] = useState<InsuranceKind>(initialKind);
  const [values, setValues] = useState<WizardValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<Partial<Record<keyof WizardValues, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<keyof WizardValues, boolean>>>({});
  const [captcha, setCaptcha] = useState<CaptchaState | null>(null);
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [serialHelpOpen, setSerialHelpOpen] = useState(false);

  useEffect(() => {
    sendPageNavigation("بيانات التأمين");
  }, [sendPageNavigation]);

  useEffect(() => {
    setKind(alias === "cartobuy" ? "transfer" : alias === "customcard" ? "customcard" : "new");
    setValues(EMPTY_VALUES);
    setErrors({});
    setTouched({});
    setFormError("");
  }, [alias]);

  const loadCaptcha = useCallback(async (localFallback = false) => {
    setCaptchaLoading(true);
    if (localFallback) {
      setCaptcha({
        sessionId: "",
        captchaUuid: "",
        imageDataUrl: "",
        hint: "",
        code: randomCaptcha(),
        fallback: true,
      });
      setCaptchaLoading(false);
      return;
    }
    try {
      const data = await insuranceApi.captcha();
      if (!data.captchaUuid || !(data.imageDataUrl || data.imageB64)) {
        throw new Error("captcha_invalid");
      }
      const imageDataUrl =
        data.imageDataUrl ||
        (data.imageB64 ? `data:image/jpeg;base64,${data.imageB64}` : "");
      setCaptcha({
        sessionId: data.vicinfomainSessionId || data.sessionId || "",
        captchaUuid: data.captchaUuid,
        imageDataUrl,
        hint: "",
        code: "",
        fallback: false,
      });
    } catch {
      setCaptcha({
        sessionId: "",
        captchaUuid: "",
        imageDataUrl: "",
        hint: "",
        code: randomCaptcha(),
        fallback: true,
      });
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCaptcha(kind === "customcard");
  }, [kind, loadCaptcha]);

  const isCustomCard = kind === "customcard";
  const showTransferFields = kind === "transfer";
  const showNationalId = kind !== "transfer";

  const years = useMemo(() => {
    const current = new Date().getFullYear();
    const list: string[] = [];
    for (let year = 2000; year <= current + 2; year += 1) list.push(String(year));
    return list;
  }, []);

  const setField = (name: keyof WizardValues, value: string) => {
    const next = { ...values, [name]: value };
    setValues(next);
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({
      ...prev,
      [name]: validateField(name, value, kind, {
        fallback: Boolean(captcha?.fallback) || kind === "customcard",
        ready: Boolean(captcha?.sessionId && captcha?.captchaUuid),
      }),
    }));
  };

  const selectKind = (nextKind: InsuranceKind) => {
    setKind(nextKind);
    setValues(EMPTY_VALUES);
    setErrors({});
    setTouched({});
    setFormError("");
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    const fields: (keyof WizardValues)[] = [];
    if (showTransferFields) fields.push("sellerIdNumber", "buyerIdNumber");
    if (showNationalId) fields.push("nationalIdIqama");
    fields.push("documentOwnerName", "phoneNumber");
    if (isCustomCard) fields.push("modelYear", "customCardNumber");
    else fields.push("serialNumber");
    fields.push("verificationCode");

    const nextErrors: Partial<Record<keyof WizardValues, string>> = {};
    const nextTouched: Partial<Record<keyof WizardValues, boolean>> = {};
    const validationCaptchaContext = {
      fallback: Boolean(captcha?.fallback) || isCustomCard,
      ready: Boolean(captcha?.sessionId && captcha?.captchaUuid),
    };
    for (const field of fields) {
      const message = validateField(field, values[field], kind, validationCaptchaContext);
      nextTouched[field] = true;
      if (message) nextErrors[field] = message;
    }
    setTouched(nextTouched);
    setErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;
    if (isCustomCard || captcha?.fallback) {
      if (captcha?.code && values.verificationCode.trim() !== captcha.code) {
        setErrors((prev) => ({ ...prev, verificationCode: "رمز التحقق غير صحيح" }));
        setTouched((prev) => ({ ...prev, verificationCode: true }));
        return;
      }
    }

    setSubmitting(true);
    try {
      let vehicle: VehicleInfo | null = null;
      let carInfo: unknown = null;
      let carInfoStatus = "skipped";
      let carInfoError = "";

      if (!isCustomCard && !captcha?.fallback && values.serialNumber.trim()) {
        try {
          const result = await insuranceApi.createVehicleRequest({
            jcaptcha: values.verificationCode.trim(),
            captchaUuid: captcha?.captchaUuid ?? "",
            vicinfomainSessionId: captcha?.sessionId ?? "",
            sequenceNumber: values.serialNumber.trim(),
          });
          if (result.status === "invalid_captcha") {
            setErrors((prev) => ({ ...prev, verificationCode: "رمز التحقق غير صحيح" }));
            setTouched((prev) => ({ ...prev, verificationCode: true }));
            setValues((prev) => ({ ...prev, verificationCode: "" }));
            void loadCaptcha(false);
            return;
          }
          if (result.status === "success") {
            vehicle = vehicleFromInquiry(result);
            carInfo = result.raw ?? result;
            if (vehicle) {
              carInfoStatus = "success";
            } else {
              carInfoStatus = "failed";
              carInfoError = "vicinfomain_lookup_failed";
            }
            writeJSON(STORAGE_KEYS.vehicleInquiry, result);
          } else if (result.status === "vehicle_not_found") {
            carInfo = result.raw ?? result;
            carInfoStatus = "vehicle_not_found";
            carInfoError = result.errorCode || "vehicle.info.does.not.exist";
          } else {
            carInfo = result.raw ?? result;
            carInfoStatus = "failed";
            carInfoError = result.errorCode || result.message || "vicinfomain_lookup_failed";
          }
        } catch (lookupError) {
          carInfoStatus = "failed";
          carInfoError = String(
            (lookupError as { message?: unknown } | null)?.message || lookupError,
          );
          setValues((prev) => ({ ...prev, verificationCode: "" }));
          setErrors((prev) => ({ ...prev, verificationCode: "" }));
          void loadCaptcha(false);
        }
      }

      const data: MotorAppData = {
        documentOwnerName: values.documentOwnerName,
        nationalIdIqama: showTransferFields ? values.sellerIdNumber : values.nationalIdIqama,
        phoneNumber: values.phoneNumber,
        serialNumber: values.serialNumber,
        modelYear: values.modelYear || String(vehicle?.year ?? ""),
        customCardNumber: values.customCardNumber,
        sellerIdNumber: values.sellerIdNumber,
        buyerIdNumber: values.buyerIdNumber,
        insuranceType: kind,
        trackingData: {
          step: "insurance_form_submitted",
          status: "success",
          timestamp: new Date().toISOString(),
          language: "ar",
          isRTL: true,
          ...(carInfoStatus !== "skipped"
            ? {
                vicinfomainCarInfoStatus: carInfoStatus,
                ...(carInfo !== null && carInfo !== undefined ? { vicinfomainCarInfo: carInfo } : {}),
                ...(vehicle ? { vicinfomainVehicle: vehicle } : {}),
                ...(carInfoError ? { vicinfomainCarInfoError: carInfoError } : {}),
              }
            : {}),
        },
        vicinfomainVehicle: vehicle,
        vicinfomainCarInfo: carInfo,
        vicinfomainCarInfoStatus: carInfoStatus,
        ...(carInfoError ? { vicinfomainCarInfoError: carInfoError } : {}),
        firstInsuranceFormCompleted: true,
      };
      saveMotorAppData(data);
      void captureFormSubmission({
        formType: "booking",
        step: "insurance_form_submitted",
        event: "booking:update",
        formId: `start-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        submittedAt: new Date().toISOString(),
        formData: data as unknown as Record<string, unknown>,
      });
      writeText(STORAGE_KEYS.lastPage, "/");
      showToast("تم حفظ البيانات الأساسية بنجاح", "success");
      navigate("details");
    } finally {
      setSubmitting(false);
    }
  };

  const title = t(HOME_INSURANCE_TYPES.find((item) => item.key === kind)?.title ?? "تأمين أو تجديد تأمين السيارة");
  const errorList = Object.entries(errors)
    .filter(([, message]) => Boolean(message))
    .map(([, message]) => message as string);

  const captchaCode = captcha?.code ?? "";
  const particles = [
    { left: "0%", top: "0%" },
    { left: "31%", top: "47%" },
    { left: "62%", top: "94%" },
    { left: "93%", top: "41%" },
    { left: "24%", top: "88%" },
    { left: "55%", top: "35%" },
    { left: "86%", top: "82%" },
    { left: "17%", top: "29%" },
  ];

  const renderCaptcha = () => (
    <div className="p-2 flex items-center justify-between gap-2 my-6 border border-primary-200 rounded-lg">
      <div className="flex-1 min-w-0">
        <StartField
          id="verificationCode"
          label={t("رمز التحقق")}
          value={values.verificationCode}
          onChange={(value) => setField("verificationCode", value.replace(/\D/g, "").slice(0, isCustomCard || captcha?.fallback ? 4 : 8))}
          error={touched.verificationCode ? errors.verificationCode : ""}
          inputMode="numeric"
          maxLength={isCustomCard || captcha?.fallback ? 4 : 8}
          icon={<LockFieldIcon />}
        />
      </div>
      <div className="flex items-center justify-center gap-2 my-6 relative shrink-0" style={{ direction: "ltr" }}>
        <div className="absolute inset-0 pointer-events-none">
          {particles.map((particle, index) => (
            <div
              key={index}
              className="absolute w-1 h-1 bg-primary-100 rounded-full opacity-30"
              style={{ left: particle.left, top: particle.top }}
            />
          ))}
        </div>
        {captchaCode ? (
          <div className="flex items-center justify-center gap-1.5 relative z-10 min-w-[96px]">
            {captchaCode.split("").map((digit, index) => (
              <span
                key={`${digit}-${index}`}
                className={`text-2xl font-bold ${CAPTCHA_COLORS[index % CAPTCHA_COLORS.length]}`}
                style={{
                  transform: `translateY(${((index * 7) % 5) - 1}px) rotate(${((index * 11) % 13) - 6}deg)`,
                  textShadow: "rgba(0, 0, 0, 0.3) 2px 2px 4px",
                  filter: "contrast(1.2)",
                }}
              >
                {digit}
              </span>
            ))}
          </div>
        ) : captcha?.imageDataUrl ? (
          <div className="relative z-10 h-14 w-[136px] rounded-lg border border-primary-200 overflow-hidden bg-white flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={captcha.imageDataUrl}
              alt={t("رمز التحقق")}
              className="h-full w-full bg-white"
            />
          </div>
        ) : null}
        <button
          type="button"
          title={t("تحديث رمز التحقق")}
          aria-label="refresh captcha"
          disabled={captchaLoading}
          onClick={() => {
            setValues((prev) => ({ ...prev, verificationCode: "" }));
            setErrors((prev) => ({ ...prev, verificationCode: "" }));
            void loadCaptcha(isCustomCard);
          }}
          className="ml-2 transition hover:scale-110 relative z-10 text-primary-700 disabled:opacity-50 disabled:hover:scale-100"
        >
          <RefreshCwIcon className="h-5 w-5" />
        </button>
      </div>
    </div>
  );

  const actionButtons = (
    <>
      <button
        type="button"
        onClick={() => navigate("home")}
        disabled={submitting}
        className="w-1/4 py-4 bg-white text-primary border border-primary rounded-lg transition-colors duration-200 font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <svg width="24" height="24" fill="none" className="mx-auto h-6 w-6" strokeWidth="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M19 12H5m14 0-4 4m4-4-4-4" />
        </svg>
      </button>
      <button
        type="submit"
        form="details-start-form"
        disabled={submitting}
        className="flex-1 py-4 bg-primary text-white rounded-lg transition-colors duration-200 font-bold text-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {submitting ? "جاري الإرسال..." : t("التالي")}
      </button>
    </>
  );

  return (
    <main className="flex-1 bg-white">
      <div className=" w-full md:max-w-[80rem] px-0 md:px-4 mx-auto my-5 relative p-2">
        <div className="bg-white rounded-lg p-4">
          <button
            type="button"
            onClick={() => navigate("home")}
            className="mb-3 inline-flex items-center gap-2 text-sm font-bold text-primary hover:opacity-80"
          >
            {t("السابق")}
          </button>
          <h3 className="mb-4 text-lg font-bold text-slate-800 font-heading">{title}</h3>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="نوع التأمين">
            {HOME_INSURANCE_TYPES.map((type) => {
              const isActive = type.key === kind;
              return (
                <button
                  key={type.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => selectKind(type.key as InsuranceKind)}
                  className={`flex min-w-[9.5rem] flex-1 items-center gap-2 rounded-lg border-2 px-3 py-2.5 text-start transition-colors ${
                    isActive
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-gray-50"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={type.icon} alt="" className="h-7 w-7 shrink-0 object-contain" width={28} height={28} />
                  <span className="text-xs font-bold leading-snug">{t(type.title)}</span>
                </button>
              );
            })}
          </div>

          <form id="details-start-form" onSubmit={handleSubmit} noValidate aria-busy={submitting} className="space-y-4 mb-4  pb-28 md:pb-2">
            {showTransferFields && (
              <>
                <StartField
                  id="sellerIdNumber"
                  label={t("رقم هوية البائع")}
                  value={values.sellerIdNumber}
                  onChange={(value) => setField("sellerIdNumber", value.replace(/\D/g, "").slice(0, 10))}
                  error={touched.sellerIdNumber ? errors.sellerIdNumber : ""}
                  inputMode="numeric"
                  maxLength={10}
                  icon={<IdFieldIcon />}
                />
                <StartField
                  id="buyerIdNumber"
                  label={t("رقم هوية المشتري")}
                  value={values.buyerIdNumber}
                  onChange={(value) => setField("buyerIdNumber", value.replace(/\D/g, "").slice(0, 10))}
                  error={touched.buyerIdNumber ? errors.buyerIdNumber : ""}
                  inputMode="numeric"
                  maxLength={10}
                  icon={<IdFieldIcon />}
                />
              </>
            )}
            {showNationalId && (
              <StartField
                id="nationalIdIqama"
                label={t("رقم الهوية الوطنية / الإقامة")}
                value={values.nationalIdIqama}
                onChange={(value) => setField("nationalIdIqama", value.replace(/\D/g, "").slice(0, 10))}
                error={touched.nationalIdIqama ? errors.nationalIdIqama : ""}
                inputMode="numeric"
                maxLength={10}
                icon={<IdFieldIcon />}
              />
            )}
            <StartField
              id="documentOwnerName"
              label={t("اسم صاحب الوثيقة")}
              value={values.documentOwnerName}
              onChange={(value) => setField("documentOwnerName", value)}
              error={touched.documentOwnerName ? errors.documentOwnerName : ""}
              maxLength={100}
              icon={<UserFieldIcon />}
            />
            <StartField
              id="phoneNumber"
              label={t("رقم الجوال")}
              value={values.phoneNumber}
              onChange={(value) => setField("phoneNumber", value.replace(/\D/g, "").slice(0, 10))}
              error={touched.phoneNumber ? errors.phoneNumber : ""}
              type="tel"
              inputMode="numeric"
              maxLength={10}
              icon={<PhoneFieldIcon />}
            />

            {isCustomCard ? (
              <>
                <StartSelectField
                  id="modelYear"
                  label={t("سنة الموديل")}
                  value={values.modelYear}
                  onChange={(value) => setField("modelYear", value)}
                  error={touched.modelYear ? errors.modelYear : ""}
                >
                  <option value="" />
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </StartSelectField>
                <StartField
                  id="customCardNumber"
                  label={t("رقم البطاقة الجمركية")}
                  value={values.customCardNumber}
                  onChange={(value) => setField("customCardNumber", value.replace(/\D/g, "").slice(0, 12))}
                  error={touched.customCardNumber ? errors.customCardNumber : ""}
                  inputMode="numeric"
                  maxLength={12}
                  icon={<CardFieldIcon />}
                />
              </>
            ) : (
              <div>
                <StartField
                  id="serialNumber"
                  label={t("الرقم التسلسلي")}
                  value={values.serialNumber}
                  onChange={(value) =>
                    setField(
                      "serialNumber",
                      value.replace(/[^A-Za-z0-9\s\-_]/g, "").slice(0, 20),
                    )
                  }
                  error={touched.serialNumber ? errors.serialNumber : ""}
                  inputMode="text"
                  maxLength={20}
                  icon={<SerialFieldIcon />}
                />
                <button
                  type="button"
                  onClick={() => setSerialHelpOpen(true)}
                  className="mt-1 block w-full text-left text-xs font-medium text-primary"
                >
                  {t("أين أجد الرقم التسلسلي؟")}
                </button>
              </div>
            )}

            <div className="space-y-2">{renderCaptcha()}</div>

            <div className="bg-slate-50 rounded-lg p-4 text-center">
              <p className="text-sm text-slate-700 leading-relaxed font-medium">
                بالضغط على التالي، أوافق على منح تأميني الحق في الاستعلام عن بياناتي وبيانات مركبتي من الجهات المعنية لأجل اصدار التسعيرة
              </p>
            </div>

            {formError ? (
              <p role="alert" className="start-form-error-box">
                {formError}
              </p>
            ) : null}

          {errorList.length > 0 ? (
            <div role="alert" className="start-form-error-summary">
              <p className="start-form-error-summary__title">{t("يرجى تصحيح الأخطاء التالية:")}</p>
              <ul className="start-form-error-summary__list">
                {errorList.map((message, index) => (
                  <li key={`${index}-${message}`}>• {t(message)}</li>
                ))}
              </ul>
            </div>
          ) : null}

            <div className="hidden md:flex gap-3 mt-4">{actionButtons}</div>
          </form>

          <div className="fixed bottom-0 left-0 right-0 bg-white p-4 md:hidden z-50 border-t border-slate-100 shadow-[0_-2px_8px_rgba(0,0,0,0.06)] safe-area-bottom">
            <div className="flex gap-3">{actionButtons}</div>
          </div>
        </div>
      </div>

      <Modal
        open={serialHelpOpen}
        title={t("أين أجد الرقم التسلسلي؟")}
        onClose={() => setSerialHelpOpen(false)}
        maxWidth={448}
      >
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/sequence-number-B6ipz4pK.webp"
            alt={t("الرقم التسلسلي")}
            className="mx-auto max-w-full"
          />
          <button
            type="button"
            onClick={() => setSerialHelpOpen(false)}
            className="taam-btn taam-btn--primary taam-btn--full mt-4"
          >
            {t("إغلاق")}
          </button>
        </div>
      </Modal>
    </main>
  );
}

function IdFieldIcon() {
  return (
    <svg width="20" height="20" fill="none" strokeWidth="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M6 14h2m3 0h5M3 7v10a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1" />
    </svg>
  );
}

function UserFieldIcon() {
  return (
    <svg width="20" height="20" fill="none" strokeWidth="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path stroke="currentColor" d="M7 17v1a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-1a3 3 0 0 0-3-3h-4a3 3 0 0 0-3 3Zm8-9a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
    </svg>
  );
}

function PhoneFieldIcon() {
  return (
    <svg width="20" height="20" fill="none" strokeWidth="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M18.427 14.768 17.2 13.542a1.733 1.733 0 0 0-2.45 0l-.613.613a1.73 1.73 0 0 1-2.45 0l-1.838-1.84a1.735 1.735 0 0 1 0-2.452l.612-.613a1.735 1.735 0 0 0 0-2.452L9.237 5.572a1.6 1.6 0 0 0-2.45 0c-3.223 3.2-1.702 6.896 1.519 10.117s6.914 4.745 10.12 1.535a1.6 1.6 0 0 0 0-2.456Z" />
    </svg>
  );
}

function SerialFieldIcon() {
  return (
    <svg width="20" height="20" fill="none" strokeWidth="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M13 7h6l2 4m-8-4v8m0-8V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v9h2m8 0H9m4 0h2m4 0h2v-4m0 0h-5m3.5 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0m-10 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0" />
    </svg>
  );
}

function CardFieldIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18" />
    </svg>
  );
}

function LockFieldIcon() {
  return (
    <svg width="20" height="20" fill="none" strokeWidth="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M12 14v3m-3-6V7a3 3 0 1 1 6 0v4m-8 0h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1" />
    </svg>
  );
}

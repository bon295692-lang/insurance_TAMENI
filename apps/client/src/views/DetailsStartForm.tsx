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

function validateField(name: keyof WizardValues, value: string, kind: InsuranceKind): string {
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
      if (!trimmed) return "الرجاء أدخال الاسم كاملا";
      if (trimmed.split(/\s+/).length < 3) return "الرجاء أدخال الاسم كاملا";
      return "";
    case "phoneNumber":
      if (!trimmed) return "يرجى إدخال رقم الهاتف";
      if (!/^05\d{8}$/.test(trimmed)) return "رقم الهاتف غير صحيح. يجب أن يبدأ ب 05";
      return "";
    case "serialNumber":
      if (kind === "customcard") return "";
      if (!trimmed) return "يرجى إدخال الرقم التسلسلي";
      if (!/^\d{6,10}$/.test(trimmed)) return "الرقم التسلسلي غير صحيح. يجب أن يكون رقم تسلسلي سعودي صحيح";
      return "";
    case "verificationCode":
      if (!trimmed) return "يرجى إدخال رمز التحقق";
      if (!/^\d{4}$/.test(trimmed)) return "رمز التحقق يجب أن يكون 4 أرقام";
      return "";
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
  return Array.from({ length: 4 }, () => Math.floor(Math.random() * 10)).join("");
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
  direction = "ltr",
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
  direction?: "ltr" | "rtl";
  icon?: ReactNode;
}) {
  const invalid = Boolean(error);
  return (
    <div className="ins-field relative">
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-4 top-2 z-10 text-[11px] font-medium text-slate-500"
      >
        {label} *
      </label>
      <div className={`start-field-box flex h-20 items-center rounded-lg border bg-white${invalid ? " invalid" : ""}`}>
        <input
          id={id}
          name={id}
          type={type}
          inputMode={inputMode}
          maxLength={maxLength}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={invalid}
          autoComplete="off"
          dir={direction}
          className="h-full w-full flex-1 bg-transparent px-4 pt-5 text-base text-slate-900 outline-none"
          style={{ direction, textAlign: direction === "rtl" ? "right" : "left" }}
        />
        <div className="ms-1 me-3 shrink-0 text-primary">{icon}</div>
      </div>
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

  const loadCaptcha = useCallback(async () => {
    setCaptchaLoading(true);
    try {
      const data = await insuranceApi.captcha();
      if (!data.captchaUuid) throw new Error("captcha_invalid");
      const hint = String(data.hint ?? "").trim();
      setCaptcha({
        sessionId: data.vicinfomainSessionId || data.sessionId || "",
        captchaUuid: data.captchaUuid,
        imageDataUrl: data.imageDataUrl || "",
        hint,
        code: /^\d{4}$/.test(hint) ? hint : "",
      });
    } catch {
      setCaptcha({ sessionId: "", captchaUuid: "", imageDataUrl: "", hint: "", code: randomCaptcha() });
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCaptcha();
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
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value, kind) }));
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
    for (const field of fields) {
      const message = validateField(field, values[field], kind);
      nextTouched[field] = true;
      if (message) nextErrors[field] = message;
    }
    setTouched(nextTouched);
    setErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      let vehicle: VehicleInfo | null = null;
      let carInfo: Record<string, unknown> | null = null;
      let carInfoStatus = "skipped";

      if (!isCustomCard && values.serialNumber.trim()) {
        try {
          const result = await insuranceApi.createVehicleRequest({
            jcaptcha: values.verificationCode.trim(),
            captchaUuid: captcha?.captchaUuid ?? "",
            vicinfomainSessionId: captcha?.sessionId ?? "",
            sequenceNumber: values.serialNumber.trim(),
            ownerName: values.documentOwnerName.trim(),
          });
          if (result.status === "invalid_captcha") {
            setErrors((prev) => ({ ...prev, verificationCode: "رمز التحقق غير صحيح" }));
            setTouched((prev) => ({ ...prev, verificationCode: true }));
            void loadCaptcha();
            return;
          }
          if (result.status === "vehicle_not_found") {
            setFormError("لا توجد بيانات للمركبة. يرجى التأكد من الرقم التسلسلي.");
            return;
          }
          if (result.status !== "success") {
            setFormError(result.message || "تعذر التحقق من بيانات المركبة. يرجى المحاولة مرة أخرى.");
            return;
          }
          vehicle = (result.vehicle as unknown as VehicleInfo | undefined) ?? null;
          carInfo = { ...result, status: "success" };
          carInfoStatus = "success";
          writeJSON(STORAGE_KEYS.vehicleInquiry, result);
        } catch {
          setFormError("تعذر إرسال النموذج. يرجى المحاولة مرة أخرى.");
          return;
        }
      }

      if (captcha?.code && values.verificationCode.trim() !== captcha.code) {
        setErrors((prev) => ({ ...prev, verificationCode: "رمز التحقق غير صحيح" }));
        setTouched((prev) => ({ ...prev, verificationCode: true }));
        return;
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
          vicinfomainCarInfo: carInfo,
          vicinfomainVehicle: vehicle,
          vicinfomainCarInfoStatus: carInfoStatus,
        },
        vicinfomainVehicle: vehicle,
        vicinfomainCarInfo: carInfo,
        vicinfomainCarInfoStatus: carInfoStatus,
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
          onChange={(value) => setField("verificationCode", value.replace(/\D/g, "").slice(0, 4))}
          error={touched.verificationCode ? errors.verificationCode : ""}
          inputMode="numeric"
          maxLength={4}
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
        <div className="flex items-center justify-center gap-1.5 relative z-10 min-w-[96px]">
          {captchaCode
            ? captchaCode.split("").map((digit, index) => (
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
              ))
            : captcha?.imageDataUrl
              ? // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={captcha.imageDataUrl}
                  alt={t("رمز التحقق")}
                  className="h-12 w-auto max-w-[140px] rounded"
                  dir="ltr"
                />
              : null}
        </div>
        <button
          type="button"
          title={t("تحديث رمز التحقق")}
          aria-label="refresh captcha"
          disabled={captchaLoading}
          onClick={() => {
            setValues((prev) => ({ ...prev, verificationCode: "" }));
            void loadCaptcha();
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

          <form id="details-start-form" onSubmit={handleSubmit} noValidate className="space-y-4 mb-4  pb-28 md:pb-2">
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
              direction="rtl"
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
                <div className="relative">
                  <label
                    htmlFor="modelYear"
                    className="pointer-events-none absolute left-4 top-2 z-10 text-[11px] font-medium text-slate-500"
                  >
                    {t("سنة الموديل")} *
                  </label>
                  <select
                    id="modelYear"
                    value={values.modelYear}
                    onChange={(event) => setField("modelYear", event.target.value)}
                    className={`start-field-box h-20 w-full rounded-lg border bg-white px-4 pt-4 text-base outline-none${
                      touched.modelYear && errors.modelYear ? " invalid" : ""
                    }`}
                  >
                    <option value="" />
                    {years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>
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
                  onChange={(value) => setField("serialNumber", value.replace(/\D/g, "").slice(0, 10))}
                  error={touched.serialNumber ? errors.serialNumber : ""}
                  inputMode="numeric"
                  maxLength={10}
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
              <p role="alert" className="px-2 text-center text-sm text-red-600">
                {formError}
              </p>
            ) : null}

            <div className="hidden md:flex gap-3 mt-4">{actionButtons}</div>
          </form>

          {errorList.length > 0 ? (
            <div role="alert" className="mt-3 px-2 text-sm text-red-600">
              <p className="font-bold">{t("يرجى تصحيح الأخطاء التالية:")}</p>
              <ul className="mt-1 space-y-1">
                {errorList.map((message) => (
                  <li key={message}>• {t(message)}</li>
                ))}
              </ul>
            </div>
          ) : null}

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
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 10h4M7 14h10" strokeLinecap="round" />
    </svg>
  );
}

function UserFieldIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6" strokeLinecap="round" />
    </svg>
  );
}

function PhoneFieldIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
      <path d="M6.6 3.5c.6-.4 1.4-.2 1.8.4l2 3.1c.3.5.2 1.2-.2 1.6L8.7 10c.8 2.3 2.7 4.2 5 5l1.4-1.5c.4-.4 1.1-.5 1.6-.2l3.1 2c.6.4.8 1.2.4 1.8l-1.2 1.8c-.4.6-1.2.9-1.9.8C10 19 5 14 4 7.9c-.1-.7.2-1.5.8-1.9l1.8-1.2z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SerialFieldIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
      <path d="M3 7h18v11H3z" strokeLinejoin="round" />
      <path d="M7 11h4M7 14h7" strokeLinecap="round" />
    </svg>
  );
}

function CardFieldIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18" />
    </svg>
  );
}

function LockFieldIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" strokeLinecap="round" />
    </svg>
  );
}

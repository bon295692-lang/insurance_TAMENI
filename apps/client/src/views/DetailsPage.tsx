"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { StepProgress } from "@/components/ui/StepProgress";
import { VEHICLE_USES } from "@/lib/mock-data";
import {
  getMotorAppData,
  isValidMotorAppData,
  saveMotorAppData,
} from "@/lib/app-data";
import { pad2, todayParts } from "@/lib/format";
import { STORAGE_KEYS, readJSON } from "@/lib/storage";
import { plateDisplayParts, vehicleFromInquiry } from "@/lib/vehicle";
import type { MotorAppData, VehicleInfo } from "@/lib/types";
import { DetailsStartForm } from "@/views/DetailsStartForm";

const MONTHS_AR = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

const LOADER_INSURERS = [
  { src: "/assets/photos/walaa.jpg", alt: "شركة ولاء للتأمين التعاوني" },
  { src: "/assets/photos/altawneih.jpg", alt: "التعاونية" },
  { src: "/assets/photos/salamih.webp", alt: "سلامة للتأمين" },
  { src: "/assets/photos/medgulf.png", alt: "ميدغلف السعودية" },
  { src: "/assets/wataniya-idnhwRQl.png", alt: "شركة الوطنية للتأمين" },
  { src: "/assets/alrajhi-C4q14rsL.png", alt: "تكافل الراجحي" },
];

function VehicleSummary({ vehicle }: { vehicle: VehicleInfo | null }) {
  const v = (vehicle ?? {}) as Partial<VehicleInfo>;
  const parts = plateDisplayParts(v.plateNumber || v.plateInfo?.plateNumber || "");
  const plate = parts.plate;
  const latinLetters = parts.letters.split("").filter((char) => char.trim());
  const digits = parts.digits;
  return (
    <div className="grid grid-cols-2 gap-4 rounded-xl border border-primary/20 bg-gradient-to-br from-primary/5 to-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary/10 text-primary">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-car h-6 w-6" aria-hidden="true">
            <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
            <circle cx="7" cy="17" r="2" />
            <path d="M9 17h6" />
            <circle cx="17" cy="17" r="2" />
          </svg>
        </div>
        <div className="min-w-0 flex-1 text-right">
          <p className="mt-1 text-sm font-bold text-slate-900">{v.make || v.vehicleMaker || "—"}</p>
          <p className="mt-1 text-sm font-bold text-slate-900">
            {[v.model || v.vehicleModel, v.year ?? v.modelYear].filter(Boolean).join(" ") || "—"}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-center sm:justify-end">
        {plate ? (
          <div
            id="plate-chars"
            className="inline-block rounded-[9px] border border-[#474747] bg-[#f6f6f6] pr-[18px] text-left"
            aria-label={`لوحة المركبة ${plate}`}
          >
            <table className="border-collapse border-r border-[#474747]">
              <tbody>
                <tr>
                  {latinLetters.map((letter, index) => (
                    <td key={`latin-${index}`} className="whitespace-nowrap border-b border-[#474747] px-2 text-center font-semibold text-slate-800">
                      <span>{letter}</span>
                    </td>
                  ))}
                  {digits ? (
                    <td className="whitespace-nowrap border-b border-[#474747] px-2 text-center font-semibold tracking-[0.2em]" style={{ direction: "ltr" }}>
                      {digits.split("").map((digit, index) => (
                        <span key={`digit-${index}`} className="inline-block min-w-[0.65rem]">
                          {digit}
                        </span>
                      ))}
                    </td>
                  ) : null}
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function DetailsPage() {
  const { navigate, sendPageNavigation, submitBookingUpdate, hydrated, currentAlias } = useApp();
  const [checked, setChecked] = useState(false);
  const [form, setForm] = useState({
    step: "isurancedetails",
    TypeOfInsuranceContract: "thirdparty",
    InsuranceStartDate: "",
    PurposeOfUse: "",
    EstimatedValue: "",
    ManufactureYear: "",
    CarMakeModel: "",
    CarModel: "",
    RepairLocation: "الورشة",
  });
  const [openSelect, setOpenSelect] = useState<"day" | "month" | "year" | "purpose" | null>(null);
  const [startDate, setStartDate] = useState(() => {
    const now = todayParts();
    return { day: now.day, month: now.month, year: now.year };
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typeError, setTypeError] = useState(false);
  const [loaderIndex, setLoaderIndex] = useState(0);
  const [vehicle, setVehicle] = useState<VehicleInfo | null>(null);
  const [storedData, setStoredData] = useState<MotorAppData | null>(null);

  useEffect(() => {
    sendPageNavigation("بيانات التأمين");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!hydrated) return;
    if (currentAlias) return;
    const data = getMotorAppData();
    if (!isValidMotorAppData(data)) {
      navigate("home", { replace: true });
      return;
    }
    setStoredData(data);
    const storedInquiry = readJSON<unknown>(STORAGE_KEYS.vehicleInquiry, null);
    const vehicleData =
      vehicleFromInquiry(data.vicinfomainVehicle) ??
      vehicleFromInquiry(data.vicinfomainCarInfo) ??
      vehicleFromInquiry(data) ??
      vehicleFromInquiry(storedInquiry);
    setVehicle(vehicleData);
    const now = todayParts();
    const iso = `${now.year}-${pad2(now.month)}-${pad2(now.day)}`;
    setForm((prev) => ({
      ...prev,
      InsuranceStartDate: data.InsuranceStartDate || iso,
      ManufactureYear: String(vehicleData?.year ?? data.modelYear ?? "").trim(),
      CarMakeModel: String(vehicleData?.make ?? "").trim(),
      CarModel: String(vehicleData?.model ?? "").trim(),
      PurposeOfUse: data.PurposeOfUse || "",
      EstimatedValue: data.EstimatedValue || "",
      RepairLocation: data.RepairLocation || "الورشة",
      TypeOfInsuranceContract: data.TypeOfInsuranceContract || "thirdparty",
    }));
    if (data.InsuranceStartDate) {
      const parsed = new Date(data.InsuranceStartDate);
      if (!Number.isNaN(parsed.getTime())) {
        setStartDate({ day: parsed.getDate(), month: parsed.getMonth() + 1, year: parsed.getFullYear() });
      }
    }
    setChecked(true);
  }, [currentAlias, hydrated, navigate]);

  useEffect(() => {
    if (!submitting) return;
    const interval = window.setInterval(() => {
      setLoaderIndex((prev) => (prev + 1) % LOADER_INSURERS.length);
    }, 850);
    return () => window.clearInterval(interval);
  }, [submitting]);

  const days = useMemo(() => Array.from({ length: 31 }, (_, index) => index + 1), []);
  const currentYear = new Date().getFullYear();
  const dateYears = useMemo(() => {
    const list: number[] = [];
    for (let year = currentYear; year <= currentYear + 1; year += 1) list.push(year);
    return list;
  }, [currentYear]);

  const update = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (!form.TypeOfInsuranceContract) {
      setTypeError(true);
      return;
    }
    const now = todayParts();
    const selectedIso = `${startDate.year}-${pad2(startDate.month)}-${pad2(startDate.day)}`;
    const todayIso = `${now.year}-${pad2(now.month)}-${pad2(now.day)}`;
    if (selectedIso < todayIso) {
      setError("لا يمكن اختيار تاريخ في الماضي.");
      return;
    }
    const base = getMotorAppData() ?? storedData;
    if (!isValidMotorAppData(base)) {
      setError("يجب إكمال النموذج الأول (البيانات الأساسية) قبل المتابعة.");
      navigate("home");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const nextData: MotorAppData = {
        ...base,
        InsuranceStartDate: selectedIso,
        EstimatedValue: form.EstimatedValue,
        CarMakeModel: form.CarMakeModel,
        CarModel: form.CarModel,
        ManufactureYear: form.ManufactureYear,
        PurposeOfUse: form.PurposeOfUse,
        RepairLocation: form.RepairLocation,
        TypeOfInsuranceContract: form.TypeOfInsuranceContract,
        vicinfomainVehicle: vehicle ?? base.vicinfomainVehicle ?? null,
        trackingData: {
          ...(base.trackingData ?? {}),
          step: "insurance_details_submitted",
          timestamp: new Date().toISOString(),
        },
      };
      saveMotorAppData(nextData);
      await submitBookingUpdate({
        type: "booking_form_submitted",
        step: "insurance_details_submitted",
        formData: {
          ...nextData,
          step: "insurance_details_submitted",
          timestamp: new Date().toISOString(),
          language: "ar",
          isRTL: true,
        },
      });
      await new Promise((resolve) => setTimeout(resolve, 10000));
      if (form.TypeOfInsuranceContract === "thirdparty") {
        navigate("service_bas");
      } else if (form.TypeOfInsuranceContract === "plus") {
        navigate("service_plus");
      } else {
        navigate("service_prem");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message === "insurance_first_form_required") {
        setError("يجب إكمال النموذج الأول (البيانات الأساسية) قبل المتابعة.");
        navigate("home");
      } else {
        setError("تعذر إرسال النموذج. يرجى المحاولة مرة أخرى.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (currentAlias) {
    return <DetailsStartForm alias={currentAlias} />;
  }

  if (!checked) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="taam-spinner" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-primary-50">
      <div className="mx-auto max-w-2xl">
        <div className="p-4">
          <StepProgress
            steps={[
              { label: "البيانات الأساسية", state: "done" },
              { label: "بيانات التأمين", state: "active" },
              { label: "قائمة الأسعار", state: "todo" },
              { label: "الملخص والدفع", state: "todo" },
            ]}
          />

          <form className="mx-auto flex w-full max-w-md flex-col gap-y-3 pb-28 md:pb-2" onSubmit={handleSubmit}>
            <VehicleSummary vehicle={vehicle} />

            <div className="space-y-1">
              <p className="mb-2 block text-right text-xs font-semibold text-slate-700">تاريخ بداية التأمين</p>
              <div className="grid grid-cols-3 gap-2">
                <div className="MuiFormControl-root MuiFormControl-fullWidth MuiTextField-root ins-field relative">
                  <label htmlFor="InsuranceStartDay" className="mb-2 block text-right text-xs font-semibold text-slate-700">
                    اليوم <span className="text-error-500">*</span>
                  </label>
                  <button
                    type="button"
                    id="InsuranceStartDay"
                    role="combobox"
                    aria-expanded={openSelect === "day"}
                    aria-haspopup="listbox"
                    onClick={() => setOpenSelect(openSelect === "day" ? null : "day")}
                    className="flex h-12 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary"
                  >
                    <span>{startDate.day}</span>
                    <svg className="h-5 w-5 text-slate-500" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z" fill="currentColor" /></svg>
                  </button>
                  <input type="hidden" name="InsuranceStartDay" value={startDate.day} />
                  <span className="sr-only">اليوم *</span>
                  {openSelect === "day" ? (
                    <div role="listbox" className="absolute right-0 top-full z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                      {days.map((day) => (
                        <button
                          key={day}
                          type="button"
                          role="option"
                          aria-selected={startDate.day === day}
                          onClick={() => {
                            setStartDate((prev) => ({ ...prev, day }));
                            setOpenSelect(null);
                          }}
                          className={`block w-full px-3 py-1.5 text-right text-sm hover:bg-slate-100 ${startDate.day === day ? "bg-blue-50 font-bold text-primary" : "text-slate-700"}`}
                        >
                          {day}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="MuiFormControl-root MuiFormControl-fullWidth MuiTextField-root ins-field relative">
                  <label htmlFor="InsuranceStartMonth" className="mb-2 block text-right text-xs font-semibold text-slate-700">
                    الشهر <span className="text-error-500">*</span>
                  </label>
                  <button
                    type="button"
                    id="InsuranceStartMonth"
                    role="combobox"
                    aria-expanded={openSelect === "month"}
                    aria-haspopup="listbox"
                    onClick={() => setOpenSelect(openSelect === "month" ? null : "month")}
                    className="flex h-12 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary"
                  >
                    <span>{MONTHS_AR[startDate.month - 1]}</span>
                    <svg className="h-5 w-5 text-slate-500" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z" fill="currentColor" /></svg>
                  </button>
                  <input type="hidden" name="InsuranceStartMonth" value={startDate.month} />
                  <span className="sr-only">الشهر *</span>
                  {openSelect === "month" ? (
                    <div role="listbox" className="absolute right-0 top-full z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                      {MONTHS_AR.map((month, index) => (
                        <button
                          key={month}
                          type="button"
                          role="option"
                          aria-selected={startDate.month === index + 1}
                          onClick={() => {
                            setStartDate((prev) => ({ ...prev, month: index + 1 }));
                            setOpenSelect(null);
                          }}
                          className={`block w-full px-3 py-1.5 text-right text-sm hover:bg-slate-100 ${startDate.month === index + 1 ? "bg-blue-50 font-bold text-primary" : "text-slate-700"}`}
                        >
                          {month}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="MuiFormControl-root MuiFormControl-fullWidth MuiTextField-root ins-field relative">
                  <label htmlFor="InsuranceStartYear" className="mb-2 block text-right text-xs font-semibold text-slate-700">
                    السنة <span className="text-error-500">*</span>
                  </label>
                  <button
                    type="button"
                    id="InsuranceStartYear"
                    role="combobox"
                    aria-expanded={openSelect === "year"}
                    aria-haspopup="listbox"
                    onClick={() => setOpenSelect(openSelect === "year" ? null : "year")}
                    className="flex h-12 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary"
                  >
                    <span>{startDate.year}</span>
                    <svg className="h-5 w-5 text-slate-500" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z" fill="currentColor" /></svg>
                  </button>
                  <input type="hidden" name="InsuranceStartYear" value={startDate.year} />
                  <span className="sr-only">السنة *</span>
                  {openSelect === "year" ? (
                    <div role="listbox" className="absolute right-0 top-full z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                      {dateYears.map((year) => (
                        <button
                          key={year}
                          type="button"
                          role="option"
                          aria-selected={startDate.year === year}
                          onClick={() => {
                            setStartDate((prev) => ({ ...prev, year }));
                            setOpenSelect(null);
                          }}
                          className={`block w-full px-3 py-1.5 text-right text-sm hover:bg-slate-100 ${startDate.year === year ? "bg-blue-50 font-bold text-primary" : "text-slate-700"}`}
                        >
                          {year}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="PurposeOfUse" className="mb-2 block text-right text-xs font-semibold text-slate-700">
                غرض استخدام المركبة <span className="text-error-500">*</span>
              </label>
              <div className="MuiFormControl-root MuiFormControl-fullWidth MuiTextField-root ins-field relative">
                <button
                  type="button"
                  id="PurposeOfUse"
                  role="combobox"
                  aria-expanded={openSelect === "purpose"}
                  aria-haspopup="listbox"
                  onClick={() => setOpenSelect(openSelect === "purpose" ? null : "purpose")}
                  className="flex h-12 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-4 text-right text-sm text-slate-900 outline-none focus:border-primary"
                >
                  <span>{form.PurposeOfUse || "\u200b"}</span>
                  <svg className="h-5 w-5 text-slate-500" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z" fill="currentColor" /></svg>
                </button>
                <input type="hidden" name="PurposeOfUse" value={form.PurposeOfUse} />
                <span className="sr-only">غرض استخدام المركبة *</span>
                {openSelect === "purpose" ? (
                  <div role="listbox" className="absolute right-0 top-full z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                    {VEHICLE_USES.map((use) => (
                      <button
                        key={use.value}
                        type="button"
                        role="option"
                        aria-selected={form.PurposeOfUse === use.label}
                        onClick={() => {
                          update("PurposeOfUse", use.label);
                          setOpenSelect(null);
                        }}
                        className="block w-full px-4 py-2 text-right text-sm text-slate-700 hover:bg-slate-100"
                      >
                        {use.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="EstimatedValue" className="mb-2 block text-right text-xs font-semibold text-slate-700">
                القيمة التقديرية <span className="text-error-500">*</span>
              </label>
              <span className="sr-only">القيمة التقديرية *</span>
              <div className="relative">
                <input
                  id="EstimatedValue"
                  name="EstimatedValue"
                  type="text"
                  inputMode="numeric"
                  required
                  value={form.EstimatedValue}
                  onChange={(event) => update("EstimatedValue", event.target.value.replace(/[^\d٠-٩]/g, ""))}
                  className="h-12 w-full rounded-lg border border-slate-300 bg-white px-4 pl-14 text-sm text-slate-900 outline-none focus:border-primary"
                  dir="ltr"
                />
                <span className="pointer-events-none absolute bottom-2 left-3 rounded-md bg-slate-100 px-2 py-1 text-primary">
                  <svg viewBox="0 0 1300 1200" className="h-4 w-4 fill-primary" aria-hidden="true">
                    <path d="M1085.73,895.8c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.33v-135.2l292.27-62.11c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.27V66.13c-50.67,28.45-95.67,66.32-132.25,110.99v403.35l-132.25,28.11V0c-50.67,28.44-95.67,66.32-132.25,110.99v525.69l-295.91,62.88c-20.06,44.47-33.33,92.75-38.42,143.37l334.33-71.05v170.26l-358.3,76.14c-20.06,44.47-33.32,92.75-38.4,143.37l375.04-79.7c30.53-6.35,56.77-24.4,73.83-49.24l68.78-101.97v-.02c7.14-10.55,11.3-23.27,11.3-36.97v-149.98l132.25-28.11v270.4l424.53-90.28Z" />
                  </svg>
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="TypeOfInsuranceContract" className="mb-2 block text-right text-xs font-semibold text-slate-700">
                نوع التأمين
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    update("TypeOfInsuranceContract", "thirdparty");
                    setTypeError(false);
                  }}
                  className={`relative rounded-xl border p-3 text-center transition-all duration-200 ${
                    form.TypeOfInsuranceContract === "thirdparty"
                      ? "border-blue-600 bg-blue-50 shadow-sm"
                      : "border-slate-300 bg-[#f3f4f6] hover:border-blue-400"
                  }`}
                >
                  {form.TypeOfInsuranceContract === "thirdparty" ? (
                    <span className="absolute left-3 top-3 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[10px] text-white">✓</span>
                  ) : null}
                  <div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-users h-4 w-4" aria-hidden="true">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                      <path d="M16 3.128a4 4 0 0 1 0 7.744" />
                      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                      <circle cx="9" cy="7" r="4" />
                    </svg>
                  </div>
                  <p className="text-sm font-bold text-slate-900">تأمين ضد الغير</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">تغطية أساسية للطرف الثالث</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    update("TypeOfInsuranceContract", "comprehensive");
                    setTypeError(false);
                  }}
                  className={`relative rounded-xl border p-3 text-center transition-all duration-200 ${
                    form.TypeOfInsuranceContract === "comprehensive"
                      ? "border-blue-600 bg-blue-50 shadow-sm"
                      : "border-slate-300 bg-[#f3f4f6] hover:border-blue-400"
                  }`}
                >
                  {form.TypeOfInsuranceContract === "comprehensive" ? (
                    <span className="absolute left-3 top-3 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[10px] text-white">✓</span>
                  ) : null}
                  <div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-clipboard-list h-4 w-4" aria-hidden="true">
                      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
                      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                      <path d="M12 11h4" />
                      <path d="M12 16h4" />
                      <path d="M8 11h.01" />
                      <path d="M8 16h.01" />
                    </svg>
                  </div>
                  <p className="text-sm font-bold text-slate-900">تأمين شامل</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">تأمينك هيرو.. يغطي سيارتك بالكامل</p>
                </button>
              </div>
              {typeError ? <p className="mt-2 text-sm text-red-500">يرجى اختيار نوع التأمين</p> : null}
            </div>

            <div>
              <label className="mb-2 block text-right text-xs font-semibold text-slate-700">مكان الإصلاح</label>
              <div className="flex w-full gap-2">
                {["الورشة", "الوكالة"].map((location) => {
                  const active = form.RepairLocation === location;
                  return (
                    <button
                      key={location}
                      type="button"
                      onClick={() => update("RepairLocation", location)}
                      className={`flex flex-1 items-center justify-center rounded-lg border px-4 py-3 text-sm font-semibold transition-colors duration-200 ${
                        active
                          ? "border-primary-700 bg-primary text-white"
                          : location === "الوكالة"
                            ? "border-primary bg-white text-gray-800"
                            : "border-transparent bg-[#F3F4F6] text-gray-800"
                      }`}
                    >
                      <span className={`ml-2 flex h-4 w-4 items-center justify-center rounded-full border-2 ${active ? "border-white" : "border-gray-400"}`}>
                        {active ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
                      </span>
                      <span>{location}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {error ? (
              <p role="alert" className="mt-2 px-2 text-center text-sm text-red-600">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className={`mt-4 hidden w-full rounded py-3 font-bold transition-all duration-300 md:block ${
                submitting ? "cursor-not-allowed bg-slate-200 text-slate-500" : "bg-primary text-white hover:bg-primary-600"
              }`}
            >
              {submitting ? (
                <span className="flex items-center justify-center">
                  <span className="ml-2 inline-block h-5 w-5 animate-spin rounded-full border-b-2 border-primary-50" />
                  جاري الإرسال...
                </span>
              ) : (
                "عرض العروض"
              )}
            </button>
            <div className="safe-area-bottom fixed bottom-0 left-0 right-0 z-50 border-t border-slate-100 bg-white p-3 shadow-[0_-2px_8px_rgba(0,0,0,0.06)] md:hidden">
              <button
                type="submit"
                disabled={submitting}
                className={`w-full rounded bg-primary py-3 text-sm font-bold text-white transition-colors duration-200 ${
                  submitting ? "cursor-not-allowed opacity-50" : "hover:bg-primary-600"
                }`}
              >
                {submitting ? "جاري الإرسال..." : "عرض العروض"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {submitting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div id="pricing-loader" className="loader-fixed block">
            <div className="processing-wrap relative min-h-[320px] w-[min(92vw,520px)] overflow-hidden rounded-2xl bg-slate-50 shadow-2xl">
              <div className="h-2 w-full overflow-hidden rounded-full bg-primary-100">
                <div className="loader-progress h-full rounded-full bg-gradient-to-r from-primary to-primary-700" />
              </div>
              <div className="processing absolute top-8 z-10 w-full text-center">
                <h1 className="text-2xl font-bold text-primary-700">جاري عرض الأسعار</h1>
                <p className="mt-2 text-slate-500">يرجى الانتظار...</p>
              </div>
              <div className="loader-wrap relative h-[320px] w-full">
                <div className="loader-building absolute inset-x-0 bottom-0 h-32 overflow-hidden" aria-hidden="true">
                  <div className="loader-building-track">
                    {Array.from({ length: 24 }).map((_, index) => (
                      <span key={`building-${index}`} className={`loader-building-block loader-building-block-${(index % 6) + 1}`} />
                    ))}
                  </div>
                </div>
                <div className="loader-clouds absolute left-8 top-24" aria-hidden="true">
                  <span className="loader-cloud loader-cloud-lg" />
                  <span className="loader-cloud loader-cloud-md" />
                  <span className="loader-cloud loader-cloud-sm" />
                </div>
                <div className="loader-car absolute bottom-14">
                  <div className="car-body">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/assets/carloader.svg" alt="" className="h-auto w-full" />
                  </div>
                  <div className="car-wheels absolute inset-x-0 bottom-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/assets/car-wheels.svg" alt="" className="h-auto w-full" />
                  </div>
                </div>
              </div>
              <div className="mt-6 w-full px-3 py-4 text-center">
                <p className="mb-2 text-xs font-semibold text-slate-500">شركات التأمين المشاركة</p>
                <div className="flex h-16 items-center justify-center rounded bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    key={LOADER_INSURERS[loaderIndex]?.alt}
                    src={LOADER_INSURERS[loaderIndex]?.src}
                    alt={LOADER_INSURERS[loaderIndex]?.alt}
                    loading="eager"
                    className="h-11 w-auto max-w-[220px] animate-fade-in object-contain"
                  />
                </div>
                <p className="mt-2 text-xs text-slate-600">{LOADER_INSURERS[loaderIndex]?.alt}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { HIJRI_MONTHS } from "@/lib/mock-data";
import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";

function HeartPulseIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-heart-pulse h-5 w-5" aria-hidden="true">
      <path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" />
      <path d="M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27" />
    </svg>
  );
}

function ChevronDown({ className }: { className: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function HealthStep1Page() {
  const { navigate, sendPageNavigation, socket, userInfo, hydrated } = useApp();
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [uid, setUid] = useState("");
  const [name, setName] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [phone, setPhone] = useState("");
  const [dobMonth, setDobMonth] = useState("1");
  const [dobYear, setDobYear] = useState("1345");
  const [privacy, setPrivacy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    sendPageNavigation("التأمين الطبي - البيانات");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!socket) return;
    const handler = (payload: { formType?: string; success?: boolean }) => {
      if (payload?.formType !== "health_care") return;
      if (!payload.success) {
        setSubmitting(false);
        setError("الاتصال غير متاح. يرجى المحاولة أخرى.");
        return;
      }
      setSubmitting(false);
      setSuccess(true);
      navigate("healthcare_step2");
    };
    socket.on("form:submitted", handler);
    return () => socket.off("form:submitted", handler);
  }, [socket, navigate]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const stored = readJSON<Record<string, string> | null>(STORAGE_KEYS.healthStep1, null);
      if (stored) {
        if (stored.UID) setUid(stored.UID);
        if (stored.documentOwnerName) setName(stored.documentOwnerName);
        if (stored.nationalIdIqama) setNationalId(stored.nationalIdIqama);
        if (stored.phoneNumber) setPhone(stored.phoneNumber);
        if (stored.dobMonth) setDobMonth(stored.dobMonth);
        if (stored.dobYear) setDobYear(stored.dobYear);
        if (stored.documentOwnerName && stored.nationalIdIqama) setPrivacy(true);
      }
    } catch {
      /* ignore */
    }
  }, [hydrated]);

  const months = useMemo(() => HIJRI_MONTHS.map((label, index) => ({ value: String(index + 1), label })), []);
  const years = useMemo(() => {
    const list: string[] = [];
    for (let year = 1345; year <= 1450; year += 1) list.push(String(year));
    return list;
  }, []);

  const formattedPhone = useMemo(() => {
    const digits = phone.replace(/\D/g, "").slice(0, 10);
    if (!digits) return "";
    if (digits.startsWith("05")) return digits.slice(0, 10);
    if (digits.startsWith("5")) return digits.slice(0, 9);
    return digits;
  }, [phone]);

  const idDigits = nationalId.replace(/\D/g, "").slice(0, 10);
  const nameTrimmed = name.trim();
  const validForm =
    Boolean(nameTrimmed) &&
    Boolean(idDigits) &&
    ((formattedPhone.startsWith("05") && formattedPhone.length === 10) || (formattedPhone.startsWith("5") && formattedPhone.length === 9)) &&
    Boolean(dobMonth) &&
    Boolean(dobYear) &&
    privacy &&
    !submitting;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!socket?.connected) {
      setError("الاتصال غير متاح. يرجى المحاولة أخرى.");
      return;
    }
    if (!validForm) return;
    setError("");
    setSubmitting(true);
    const birthDate = `${dobMonth}-${dobYear}`;
    const payload = {
      UID: uid || "",
      documentOwnerName: nameTrimmed,
      nationalIdIqama: idDigits,
      phoneNumber: formattedPhone,
      birthDate,
      dobMonth,
      dobYear,
      privacyNotice: true,
      step: "healthcare step1",
      userId: userInfo?.uuid ?? "guest",
      uuid: userInfo?.uuid ?? "guest",
      timestamp: new Date().toISOString(),
    };
    try {
      writeJSON(STORAGE_KEYS.healthStep1, {
        UID: payload.UID,
        documentOwnerName: payload.documentOwnerName,
        nationalIdIqama: payload.nationalIdIqama,
        phoneNumber: payload.phoneNumber,
        birthDate,
        dobMonth,
        dobYear,
      });
    } catch {
      /* ignore */
    }
    socket.emit("health:submitted", payload);
  };

  return (
    <div className="min-h-screen bg-white text-gray-900" dir="rtl">
      <div className="mx-auto max-w-md">
        <div className="mobile-hero2 relative mt-4 h-[250px] overflow-hidden rounded-2xl">
          <div className="absolute inset-0 bg-primary-800/60" />
          <div className="relative z-20 p-6">
            <div className="inline-block rounded-full bg-primary-500 px-3 py-1 text-sm font-medium text-primary-50">التأمين الطبي</div>
            <div className="pt-4">
              <h1 className="mb-4 text-xl font-bold text-primary-50">احصل على عرض أسعار للتأمين الطبي</h1>
              <div className="mb-6 space-y-2">
                <label className="flex items-center space-x-3 rtl:space-x-reverse">
                  <span className="text-primary-700"><HeartPulseIcon /></span>
                  <span className="text-primary-50">تغطيات متنوعة وأسعار تنافسية</span>
                </label>
                <label className="flex items-center space-x-3 rtl:space-x-reverse">
                  <span className="text-primary-700"><HeartPulseIcon /></span>
                  <span className="text-primary-50">مقارنة العروض بسهولة</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-20 -mt-6 rounded-2xl border border-gray-100 bg-white p-3 shadow-md">
          <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-sky-50 p-1">
            <button
              type="button"
              onClick={() => setMode("new")}
              className={`rounded-lg px-2 py-2.5 text-sm font-bold transition-all ${
                mode === "new" ? "bg-primary text-primary-foreground shadow-sm" : "text-slate-600 hover:bg-primary/10 hover:text-primary"
              }`}
            >
              تأمين جديد
            </button>
            <button
              type="button"
              onClick={() => setMode("existing")}
              className={`rounded-lg px-2 py-2.5 text-sm font-bold transition-all ${
                mode === "existing" ? "bg-primary text-primary-foreground shadow-sm" : "text-slate-600 hover:bg-primary/10 hover:text-primary"
              }`}
            >
              كمّل بالتسعيرة السابقة
            </button>
          </div>

          {mode === "existing" ? (
            <div className="space-y-4 p-4 text-center">
              <p className="text-base font-medium text-gray-500">كمّل بالتسعيرة السابقة: (قريباً)</p>
              <button
                type="button"
                onClick={() => setMode("new")}
                className="rounded-lg border border-primary px-4 py-2 text-sm font-bold text-primary"
              >
                تأمين جديد
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mb-4 space-y-4">
              <div className="relative">
                <input
                  id="UID"
                  type="text"
                  placeholder=" "
                  className="peer w-full rounded-lg border border-slate-300 px-4 pb-2 pt-6 text-left text-sm outline-none transition-all duration-200 focus:ring-2 focus:ring-primary-200"
                  dir="rtl"
                  name="UID"
                  autoComplete="off"
                  value={uid}
                  onChange={(event) => setUid(event.target.value.replace(/\D/g, "").slice(0, 10))}
                  inputMode="numeric"
                  maxLength={10}
                />
                <label
                  htmlFor="UID"
                  className="pointer-events-none absolute right-4 top-2 text-md text-slate-500 transition-all duration-200 peer-placeholder-shown:top-4 peer-placeholder-shown:text-sm peer-focus:top-2 peer-focus:text-md"
                >
                  الرقم الموحد
                </label>
              </div>
              <div className="relative">
                <input
                  id="documentOwnerName"
                  type="text"
                  placeholder=" "
                  required
                  className="peer w-full rounded-lg border border-slate-300 px-4 pb-2 pt-6 text-left text-sm outline-none transition-all duration-200 focus:ring-2 focus:ring-primary-200"
                  dir="rtl"
                  name="documentOwnerName"
                  autoComplete="off"
                  maxLength={100}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
                <label
                  htmlFor="documentOwnerName"
                  className="pointer-events-none absolute right-4 top-2 text-md text-slate-500 transition-all duration-200 peer-placeholder-shown:top-4 peer-placeholder-shown:text-sm peer-focus:top-2 peer-focus:text-md"
                >
                  الاسم كاملا
                </label>
              </div>
              <div className="relative">
                <input
                  id="nationalIdIqama"
                  type="text"
                  placeholder=" "
                  required
                  className="peer w-full rounded-lg border border-slate-300 px-4 pb-2 pt-6 text-left text-sm outline-none transition-all duration-200 focus:ring-2 focus:ring-primary-200"
                  dir="ltr"
                  name="nationalIdIqama"
                  autoComplete="off"
                  maxLength={10}
                  value={nationalId}
                  onChange={(event) => setNationalId(event.target.value.replace(/\D/g, "").slice(0, 10))}
                  inputMode="numeric"
                />
                <label
                  htmlFor="nationalIdIqama"
                  className="pointer-events-none absolute right-4 top-2 text-md text-slate-500 transition-all duration-200 peer-placeholder-shown:top-4 peer-placeholder-shown:text-sm peer-focus:top-2 peer-focus:text-md"
                >
                  الهوية الوطنية / الإقامة
                </label>
              </div>
              <div className="relative">
                <input
                  id="phoneNumber"
                  type="tel"
                  placeholder=" "
                  required
                  className="peer w-full rounded-lg border border-slate-300 px-4 pb-2 pt-6 text-left text-sm outline-none transition-all duration-200 focus:ring-2 focus:ring-primary-200"
                  dir="ltr"
                  name="phoneNumber"
                  autoComplete="off"
                  maxLength={10}
                  value={formattedPhone}
                  onChange={(event) => setPhone(event.target.value)}
                  inputMode="numeric"
                />
                <label
                  htmlFor="phoneNumber"
                  className="pointer-events-none absolute right-4 top-2 text-md text-slate-500 transition-all duration-200 peer-placeholder-shown:top-4 peer-placeholder-shown:text-sm peer-focus:top-2 peer-focus:text-md"
                >
                  رقم الجوال
                </label>
              </div>
              <div className="space-y-2">
                <label className="mb-2 block text-right text-sm font-medium text-gray-700">
                  تاريخ الميلاد (هجري) <span className="text-error-500">*</span>
                </label>
                <div className="grid grid-cols-12 gap-2">
                  <div className="relative col-span-7 min-w-0">
                    <select
                      value={dobMonth}
                      onChange={(event) => setDobMonth(event.target.value)}
                      className="health-hijri-select h-12 w-full min-w-0 rounded-lg border border-gray-200 pl-10 pr-3 text-right text-gray-800 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                      dir="rtl"
                    >
                      {months.map((month) => (
                        <option key={month.value} value={month.value} className="text-gray-900">
                          {month.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="lucide lucide-chevron-down pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  </div>
                  <div className="relative col-span-5 min-w-0">
                    <select
                      value={dobYear}
                      onChange={(event) => setDobYear(event.target.value)}
                      className="health-hijri-select h-12 w-full min-w-0 rounded-lg border border-gray-200 pl-3 pr-10 text-left text-gray-800 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                      dir="ltr"
                    >
                      {years.map((year) => (
                        <option key={year} value={year} className="text-gray-900">
                          {year}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="lucide lucide-chevron-down pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  </div>
                </div>
              </div>

              <label className="flex select-none items-center gap-2 text-sm font-medium leading-none text-gray-800">
                <input
                  type="checkbox"
                  checked={privacy}
                  onChange={(event) => setPrivacy(event.target.checked)}
                  className="h-[20px] w-[20px] shrink-0 cursor-pointer rounded-sm border border-gray-300"
                  style={{ accentColor: "var(--primary)" }}
                />
                <p className="text-sm">
                  بالمتابعة، أقر بقراءة وفهم وقبول{" "}
                  <a target="_blank" rel="noreferrer" className="text-primary-700 underline hover:text-primary-800" href="https://short.tree.com.sa/oaPNt7Ash">
                    إشعار الخصوصية
                  </a>{" "}
                  لشركة تري الرقمية لوكالة التأمين
                </p>
              </label>

              {error ? (
                <p role="alert" className="text-center text-sm text-red-600">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={!validForm}
                className={`w-full rounded-xl py-4 text-lg font-bold text-white transition-all duration-200 ${
                  validForm ? "cursor-pointer bg-primary hover:bg-primary/90" : "cursor-not-allowed bg-slate-300 opacity-60"
                }`}
              >
                {submitting ? "جاري الإرسال..." : "احصل على عرض أسعار"}
              </button>
              {success ? <p className="text-center text-sm text-success-600">تم إرسال البيانات بنجاح.</p> : null}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

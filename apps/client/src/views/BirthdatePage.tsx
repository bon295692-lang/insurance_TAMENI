"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { isValidCalendarDate } from "@/lib/format";
import { STORAGE_KEYS, writeJSON } from "@/lib/storage";

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

export function BirthdatePage() {
  const { sendPageNavigation, sendBirthdateData, socket, navigate, userInfo, hydrated } = useApp();
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    sendPageNavigation("تاريخ الميلاد");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!socket) return;
    const onSubmit = (payload: { formType?: string; success?: boolean }) => {
      if (payload?.formType !== "birthdate") return;
      if (!payload.success) {
        setSubmitting(false);
        setError("تعذر إرسال تاريخ الميلاد. يرجى المحاولة مرة أخرى.");
      } else {
        setSubmitting(false);
      }
    };
    const onError = (payload: { message?: string }) => {
      if (payload?.message && payload.message.includes("CSRF")) {
        setSubmitting(false);
        setError("تعذر إرسال تاريخ الميلاد. يرجى تحديث الصفحة والمحاولة مرة أخرى.");
      }
    };
    socket.on("form:submitted", onSubmit);
    socket.on("error", onError);
    return () => {
      socket.off("form:submitted", onSubmit);
      socket.off("error", onError);
    };
  }, [socket]);

  const yearOptions = useMemo(() => {
    const maxYear = new Date().getFullYear() - 18;
    const list: string[] = [];
    for (let y = maxYear; y >= maxYear - 68; y -= 1) list.push(String(y));
    return list;
  }, []);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!day || !month || !year) {
      setError("الرجاء إدخال تاريخ الميلاد بالكامل");
      return;
    }
    if (!isValidCalendarDate(Number(year), Number(month), Number(day))) {
      setError("تاريخ الميلاد غير صحيح");
      return;
    }
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setFullYear(cutoff.getFullYear() - 18);
    const birth = new Date(Number(year), Number(month) - 1, Number(day));
    if (birth > cutoff) {
      setError("يجب أن يكون عمرك 18 سنة على الأقل");
      return;
    }
    if (submitting) return;
    setError("");
    setSubmitting(true);
    const monthName = MONTHS[Number(month) - 1] ?? month;
    const payload = {
      birthDate: `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`,
      day,
      month,
      year,
      monthName,
      userId: userInfo?.uuid ?? "guest",
      uuid: userInfo?.uuid ?? "guest",
      timestamp: new Date().toISOString(),
    };
    writeJSON(STORAGE_KEYS.birthdate, payload);
    sendBirthdateData(payload);
    window.setTimeout(() => {
      setSubmitting(false);
      navigate("account");
    }, 900);
  };

  if (!hydrated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="taam-spinner" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
          <h2 className="mb-6 text-center text-lg font-bold leading-8 text-gray-800">لتأكيد هويتك الرجاء أدخال تاريخ الميلاد</h2>
          <form onSubmit={handleSubmit}>
            <div className="mb-4 grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="birth-day" className="mb-2 block text-sm font-medium text-gray-700">
                  اليوم
                </label>
                <select
                  id="birth-day"
                  value={day}
                  onChange={(event) => setDay(event.target.value)}
                  className="h-12 w-full rounded-lg border border-gray-200 bg-white px-3 text-gray-800 focus:border-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-700"
                >
                  <option value="">اليوم</option>
                  {Array.from({ length: 31 }, (_, index) => String(index + 1)).map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="birth-month" className="mb-2 block text-sm font-medium text-gray-700">
                  الشهر
                </label>
                <select
                  id="birth-month"
                  value={month}
                  onChange={(event) => setMonth(event.target.value)}
                  className="h-12 w-full rounded-lg border border-gray-200 bg-white px-2 text-gray-800 focus:border-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-700"
                >
                  <option value="">الشهر</option>
                  {MONTHS.map((name, index) => (
                    <option key={name} value={String(index + 1)}>
                      {index + 1} {name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="birth-year" className="mb-2 block text-sm font-medium text-gray-700">
                  السنة
                </label>
                <select
                  id="birth-year"
                  value={year}
                  onChange={(event) => setYear(event.target.value)}
                  className="h-12 w-full rounded-lg border border-gray-200 bg-white px-2 text-gray-800 focus:border-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-700"
                >
                  <option value="">السنة</option>
                  {yearOptions.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {error ? <div className="mb-4 text-sm text-red-600">{error}</div> : null}
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-primary py-3 font-bold text-white transition hover:bg-primary-600 disabled:opacity-60"
            >
              {submitting ? "جاري التحقق..." : "تأكيد"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { BOOKING_TIMES } from "@/lib/mock-data";
import { STORAGE_KEYS, writeJSON } from "@/lib/storage";

export type BookingMode = "edit" | "cancel";

export function EditBookingPage({ mode }: { mode: BookingMode }) {
  const { navigate, sendPageNavigation, socket, submitBookingUpdate } = useApp();
  const [form, setForm] = useState({ name: "", phone: "", id: "", date: "", time: "" });
  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    sendPageNavigation("حجز موعد");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!socket) return;
    const onRedirect = (payload: { page?: string; pageName?: string }) => {
      if (payload?.page) {
        sendPageNavigation(payload.pageName || "حجز موعد");
        navigate(payload.page);
      }
    };
    socket.on("admin:redirect", onRedirect);
    return () => socket.off("admin:redirect", onRedirect);
  }, [socket, navigate, sendPageNavigation]);

  const validateField = (key: keyof typeof form, value: string): string | undefined => {
    switch (key) {
      case "name": {
        if (!value.trim()) return "الأسم مطلوب";
        if (value.trim().length < 4) return "الرجاء أدخال الأسم كاملا";
        return undefined;
      }
      case "phone": {
        if (!value.trim()) return "رقم الجوال مطلوب";
        const digits = value.replace(/\s/g, "");
        if (!/^05\d{8}$/.test(digits)) return "رقم الجوال يجب أن يبدأ بـ 05 ويحتوي على 10 أرقام";
        return undefined;
      }
      case "id": {
        if (!value.trim()) return "رقم الهوية الوطنية / الإقامة مطلوب";
        if (!/^[0-9]{10}$/.test(value.replace(/\s/g, ""))) return "رقم الهوية الوطنية / الإقامة يجب أن يحتوي على 10 أرقام";
        return undefined;
      }
      case "date": {
        if (!value.trim()) return "التاريخ مطلوب";
        const chosen = new Date(value);
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        if (chosen < now) return "لا يمكن اختيار تاريخ في الماضي";
        return undefined;
      }
      case "time":
        if (!value.trim()) return "موعد الخدمة مطلوب";
        return undefined;
      default:
        return undefined;
    }
  };

  const handleChange = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (touched[key]) {
      setErrors((prev) => ({ ...prev, [key]: validateField(key, value) }));
    }
  };

  const handleBlur = (key: keyof typeof form) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
    setErrors((prev) => ({ ...prev, [key]: validateField(key, form[key]) }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string | undefined> = {};
    (Object.keys(form) as (keyof typeof form)[]).forEach((key) => {
      nextErrors[key] = validateField(key, form[key]);
    });
    setErrors(nextErrors);
    setTouched({ name: true, phone: true, id: true, date: true, time: true });
    if (Object.values(nextErrors).some((value) => value !== undefined)) {
      const firstKey = (Object.keys(nextErrors) as (keyof typeof form)[]).find((key) => nextErrors[key]);
      if (firstKey) {
        const el = document.getElementById(`booking-${firstKey}`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus();
      }
      return;
    }
    setSubmitting(true);
    try {
      writeJSON(STORAGE_KEYS.totalpricebo, "46");
      writeJSON(STORAGE_KEYS.price, "40");
      writeJSON(STORAGE_KEYS.pricetax, "6");
      await submitBookingUpdate({
        type: "booking_form_submitted",
        formData: { ...form, mode },
        timestamp: new Date().toISOString(),
      });
      setSubmitting(false);
      navigate("invoice");
    } catch {
      setSubmitting(false);
    }
  };

  const inputClass = (key: keyof typeof form) =>
    `h-12 w-full rounded-lg border px-3 text-right outline-none transition focus:ring-2 ${
      errors[key] && touched[key]
        ? "border-red-400 focus:border-red-500 focus:ring-red-100"
        : "border-gray-200 focus:border-primary focus:ring-primary/20"
    }`;

  return (
    <div className="min-h-screen bg-white" dir="rtl">
      <div className="container mx-auto py-10">
        <h1 className="mb-6 text-2xl font-bold text-main lg:text-5xl">خدمة الفحص الفني الدوري</h1>
        <h2 className="mb-10 text-2xl font-semibold text-main lg:text-4xl">
          {mode === "cancel" ? "إلغاء موعد" : "تعديل موعد"}
        </h2>

        <form onSubmit={handleSubmit} className="mt-10 flex flex-col gap-4 lg:mt-16" noValidate>
          <h3 className="text-xl font-bold text-gray-500 lg:text-2xl">المعلومات الشخصية</h3>

          <div className="max-w-sm space-y-2">
            <label htmlFor="booking-name" className="block text-sm font-medium text-gray-700">
              الأسم
            </label>
            <input
              id="booking-name"
              name="name"
              value={form.name}
              onChange={(event) => handleChange("name", event.target.value)}
              onBlur={() => handleBlur("name")}
              placeholder="أكتب أسمك هنا..."
              className={inputClass("name")}
            />
            {errors.name && touched.name ? <p className="mt-1 text-sm text-red-500">{errors.name}</p> : null}
          </div>

          <div className="flex flex-wrap gap-2 lg:gap-10">
            <div className="max-w-sm flex-1 space-y-2">
              <label htmlFor="booking-phone" className="block text-sm font-medium text-gray-700">
                رقم الجوال
              </label>
              <div className="relative">
                <div className="flex h-12 items-center rounded-lg border border-gray-200 bg-white focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
                  <span className="p-2 text-lg">🇸🇦</span>
                  <input
                    id="booking-phone"
                    name="phone"
                    value={form.phone}
                    onChange={(event) => handleChange("phone", event.target.value.replace(/[^\d\s]/g, "").slice(0, 10))}
                    onBlur={() => handleBlur("phone")}
                    placeholder="أكتب رقم الجوال هنا..."
                    dir="ltr"
                    inputMode="numeric"
                    className="h-full flex-1 border-0 bg-transparent px-3 text-left outline-none"
                  />
                </div>
              </div>
              {errors.phone && touched.phone ? <p className="mt-1 text-sm text-red-500">{errors.phone}</p> : null}
            </div>

            <div className="max-w-sm space-y-2">
              <label htmlFor="booking-id" className="block text-sm font-medium text-gray-700">
                رقم الهوية الوطنية / الاقامة
              </label>
              <input
                id="booking-id"
                name="id"
                value={form.id}
                onChange={(event) => handleChange("id", event.target.value.replace(/\D/g, "").slice(0, 10))}
                onBlur={() => handleBlur("id")}
                placeholder="...أكتب رقم الهوية الوطنية / الاقامة هنا"
                dir="ltr"
                inputMode="numeric"
                className={inputClass("id")}
              />
              {errors.id && touched.id ? <p className="mt-1 text-sm text-red-500">{errors.id}</p> : null}
            </div>
          </div>

          <h3 className="mt-6 text-xl font-bold text-gray-500 lg:mt-10 lg:text-2xl">موعد الخدمة</h3>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="max-w-sm space-y-2">
              <label htmlFor="booking-date" className="block text-sm font-medium text-gray-700">
                التاريخ
              </label>
              <div className="relative flex gap-2">
                <input
                  ref={dateInputRef}
                  id="booking-date"
                  name="date"
                  type="date"
                  value={form.date}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(event) => handleChange("date", event.target.value)}
                  onBlur={() => handleBlur("date")}
                  className={inputClass("date")}
                />
                <button
                  type="button"
                  onClick={() => {
                    const input = dateInputRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
                    if (input?.showPicker) input.showPicker();
                    else input?.focus();
                  }}
                  className={`flex h-10 w-10 items-center justify-center rounded-md border transition-colors ${
                    errors.date && touched.date
                      ? "border-red-500 hover:bg-red-50"
                      : "border-gray-300 hover:bg-gray-50"
                  }`}
                  title="اختر التاريخ"
                  aria-label="اختر التاريخ"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4 text-gray-600">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                </button>
              </div>
              {errors.date && touched.date ? <p className="mt-1 text-sm text-red-500">{errors.date}</p> : null}
            </div>

            <div className="max-w-sm space-y-2">
              <label htmlFor="booking-time" className="block text-sm font-medium text-gray-700">
                موعد الخدمة
              </label>
              <select
                id="booking-time"
                name="time"
                value={form.time}
                onChange={(event) => handleChange("time", event.target.value)}
                onBlur={() => handleBlur("time")}
                className={inputClass("time")}
              >
                <option value="">أختر موعد الخدمة</option>
                {BOOKING_TIMES.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
              {errors.time && touched.time ? <p className="mt-1 text-sm text-red-500">{errors.time}</p> : null}
            </div>
          </div>

          <div className="mt-2 max-w-lg rounded-md bg-red-50 px-4 py-2">
            <p className="flex items-center gap-2 text-red-600">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-red-500 text-xs font-bold">!</span>
              الحضور على الموعد يسهم في سرعة و جودة الخدمة و في حال عدم الحضور، لن يسمح بحجز موعد آخر إلا بعد 48 ساعة وحسب الاوقات المتاحة
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 h-12 w-full max-w-xs rounded-lg bg-primary font-bold text-white transition hover:bg-primary-600 disabled:opacity-60"
          >
            {submitting ? "جاري الإرسال..." : "التالي"}
          </button>
        </form>
      </div>
    </div>
  );
}

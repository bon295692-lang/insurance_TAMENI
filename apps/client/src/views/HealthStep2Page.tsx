"use client";

import { useEffect } from "react";
import { useApp } from "@/components/providers/AppProvider";

function ClockIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-clock h-8 w-8" aria-hidden="true">
      <path d="M12 6v6l4 2" />
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
}

export function HealthStep2Page() {
  const { navigate, sendPageNavigation } = useApp();

  useEffect(() => {
    sendPageNavigation("التأمين الطبي - معلومات المؤمن لهم");
  }, [sendPageNavigation]);

  return (
    <div className="min-h-screen bg-white text-gray-900" dir="rtl">
      <div className="mx-auto max-w-md px-4 pb-10">
        <div className="mt-10 flex flex-col items-center rounded-2xl border border-gray-100 bg-gradient-to-b from-sky-50 to-white p-8 text-center shadow-md">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ClockIcon />
          </div>
          <p className="text-sm font-semibold text-primary">التأمين الصحي لحاملي الإقامة المميزة </p>
          <h1 className="mt-2 text-xl font-bold text-slate-900">معلومات المؤمن لهم</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">هذه الخطوة قيد التطوير وستكون متاحة قريباً.</p>
          <p className="mt-1 text-lg font-bold text-slate-800">قريباً</p>
          <button
            type="button"
            onClick={() => navigate("home")}
            className="mt-8 w-full rounded-xl bg-primary py-3 text-base font-bold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.99]"
          >
            العودة إلى الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
}

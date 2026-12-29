"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { CheckCircleIcon } from "@/components/ui/Icons";

export function SuccessMessagePage() {
  const { sendPageNavigation } = useApp();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    sendPageNavigation("نجاح الدفع");
  }, [sendPageNavigation]);

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 1800);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen bg-white" dir="rtl">
      <main className="flex min-h-[70vh] items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-lg">
          <div
            className={`mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full transition-colors duration-500 ${
              loading ? "bg-slate-100 text-slate-400" : "bg-green-100 text-green-600"
            }`}
          >
            {loading ? (
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-300 border-t-slate-500" />
            ) : (
              <CheckCircleIcon className="h-12 w-12" />
            )}
          </div>
          <p className={`text-lg font-bold leading-8 transition-colors duration-500 ${loading ? "text-slate-500" : "text-green-700"}`}>
            {loading ? "جاري المعالجة..." : "تم استلام الدفع بنجاح , يرجىى أكمال الخطوات لإصدار وثيقة التأمين"}
          </p>
        </div>
      </main>
    </div>
  );
}

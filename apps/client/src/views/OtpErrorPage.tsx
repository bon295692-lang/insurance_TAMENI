"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { getOrderSummary } from "@/lib/app-data";
import { STORAGE_KEYS, readJSON } from "@/lib/storage";

export function OtpErrorPage() {
  const { navigate, sendPageNavigation, hydrated } = useApp();
  const [lastFour, setLastFour] = useState("");
  const [amount, setAmount] = useState(0);
  const [brandType, setBrandType] = useState<string | null>(null);
  const [bankImage, setBankImage] = useState<string | null>(null);

  useEffect(() => {
    sendPageNavigation("خطأ رمز التحقق");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const storedLastFour = readJSON<string | number>(STORAGE_KEYS.lastfour, "");
      setLastFour(String(storedLastFour || "").replace(/\D/g, "").slice(-4));
      const storedBrand = readJSON<string | null>(STORAGE_KEYS.brandType, null);
      if (storedBrand) setBrandType(String(storedBrand));
      const storedBank = readJSON<string | null>(STORAGE_KEYS.bankimage, null);
      if (storedBank) setBankImage(String(storedBank));
      const summary = getOrderSummary();
      const finalAmount = readJSON<number | string>(STORAGE_KEYS.finalPaymentAmount, 0);
      if (summary) setAmount(Number(summary.totalPrice.toFixed(2)));
      else if (Number.isFinite(Number(finalAmount))) setAmount(Number(Number(finalAmount).toFixed(2)));
    } catch {
      /* ignore */
    }
  }, [hydrated]);

  const close = () => navigate("pay");

  return (
    <div className="otp-page min-h-screen bg-gray-100" dir="rtl">
      <main className="mt-2 p-4">
        <div className="pointer-events-none mx-auto max-w-2xl select-none rounded-lg bg-white p-4 opacity-40 shadow-lg">
          <div className="flex items-center justify-between">
            {brandType === "VISA" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/assets/bks/visa.png" alt="visa" className="h-10" />
            ) : brandType === "MASTERCARD" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/assets/bks/MASTERCARD.png" alt="mastercard" className="h-16" />
            ) : (
              <span />
            )}
            {bankImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={bankImage} alt="bankimage" className="h-10 object-contain" />
            ) : null}
          </div>
          <div className="mb-6 mt-2 rounded-lg bg-gray-50 p-4 text-right text-sm leading-relaxed text-gray-700">
            <p className="mt-2 font-base text-black">
              سيتم الاتصال بك من قبل البنك المصدر للبطاقة الائتمانية المنتهية بـ <b>{lastFour || "****"}</b>، يرجى اتباع الرد الآلي لإرسال رمز التحقق برسالة نصية.
            </p>
          </div>
          <div className="h-14 rounded-lg border border-gray-200 bg-gray-100" />
        </div>
      </main>

      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="otp-error-title">
        <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="border-b border-amber-100 bg-amber-50 px-6 py-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-wallet h-7 w-7" aria-hidden="true">
                    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
                    <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
                  </svg>
                </div>
                <div>
                  <h3 id="otp-error-title" className="text-lg font-bold text-amber-900">
                    تم رفض الطلب
                  </h3>
                  <p className="mt-1 text-sm font-semibold text-amber-800">لا يوجد رصيد كافي</p>
                </div>
              </div>
              <button
                type="button"
                onClick={close}
                className="rounded-lg p-1 text-gray-500 transition-colors hover:bg-white hover:text-gray-800"
                aria-label="إغلاق"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-x h-5 w-5" aria-hidden="true">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>
          </div>
          <div className="p-6 text-right">
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-100 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-circle-alert h-5 w-5 shrink-0 text-amber-600" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" x2="12" y1="8" y2="12" />
                <line x1="12" x2="12.01" y1="16" y2="16" />
              </svg>
              <span>
                رفض البنك المصدر للبطاقة عملية التحقق بسبب <span className="font-bold">عدم توفر رصيد كافٍ</span> لإتمام الدفع.
              </span>
            </div>
            <ul className="space-y-2 text-sm text-gray-700">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>تأكد من وجود رصيد كافٍ في حساب البطاقة أو الحساب المرتبط بها</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>يمكنك استخدام بطاقة أخرى أو التواصل مع البنك لزيادة الحد المتاح</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>لن تتم عملية الدفع حتى يتوفر رصيد يغطي قيمة بوليصة التأمين</span>
              </li>
            </ul>
            <button
              type="button"
              onClick={close}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-white transition-colors hover:bg-primary/90"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-credit-card h-4 w-4" aria-hidden="true">
                <rect width="20" height="14" x="2" y="5" rx="2" />
                <line x1="2" x2="22" y1="10" y2="10" />
              </svg>
              العودة إلى الدفع
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

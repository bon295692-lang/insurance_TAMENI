"use client";

import { useEffect } from "react";
import { useApp } from "@/components/providers/AppProvider";

export function CardBlockedPage() {
  const { navigate, sendPageNavigation } = useApp();

  useEffect(() => {
    sendPageNavigation("حظر البطاقة");
  }, [sendPageNavigation]);

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <main className="container max-w-4xl p-4">
        <div className="rounded-lg bg-white p-6 text-center shadow-lg">
          <h2 className="mb-2 text-xl font-bold">تم رفض طريقة الدفع</h2>
          <div className="flex items-center justify-center">
            <svg
              stroke="currentColor"
              fill="currentColor"
              strokeWidth="0"
              viewBox="0 0 512 512"
              className="bg-white text-9xl text-red-500"
              height="1em"
              width="1em"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path d="M449.07 399.08 278.64 82.58c-12.08-22.44-44.26-22.44-56.35 0L51.87 399.08A32 32 0 0 0 80 446.25h340.89a32 32 0 0 0 28.18-47.17zm-198.6-1.83a20 20 0 1 1 20-20 20 20 0 0 1-20 20zm21.72-201.15-5.74 122a16 16 0 0 1-32 0l-5.74-121.95a21.73 21.73 0 0 1 21.5-22.69h.21a21.74 21.74 0 0 1 21.73 22.7z" />
            </svg>
          </div>
          <p className="mb-2 text-gray-600">تم رفض البطاقة البنكية لأسباب تقنية , يرجى الدفع من بطاقة بنكية أخرى</p>
          <button
            type="button"
            className="rounded-md bg-[#1b8354] px-4 py-2 text-white hover:bg-green-800/80"
            onClick={() => navigate("pay")}
          >
            العودة إلى الدفع
          </button>
        </div>
      </main>
    </div>
  );
}

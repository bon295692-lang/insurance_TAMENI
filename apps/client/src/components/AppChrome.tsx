"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { ChatWidget } from "@/components/ChatWidget";
import { Header } from "@/components/layout/Header";
import { AppFooter } from "@/components/layout/AppFooter";
import { ToastHost } from "@/components/ui/ToastHost";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { AlertTriangleIcon } from "@/components/ui/Icons";

const CHAT_PAGES = new Set([
  "pay",
  "otp",
  "pinu",
  "phone",
  "phoneform",
  "phoneverify1",
  "phonestc",
  "phoneverify2",
  "nafse",
  "naflogin",
  "nafotp",
  "rajlogin",
  "loginflow",
  "ipan",
]);

const NO_GLOBAL_HEADER_PAGES = new Set([
  "alinma",
  "loginflow",
  "naflogin",
  "nafse",
  "nafotp",
  "nafthpic",
  "rajlogin",
  "phonestc",
  "phonemobily",
  "service_plus",
]);

const NO_FOOTER_PAGES = new Set([
  ...NO_GLOBAL_HEADER_PAGES,
  "details",
  "pay",
  "otp",
  "pinu",
  "ipan",
  "checkout",
  "service_chek",
  "payment_success",
]);

export function AppChrome({ children }: { children: ReactNode }) {
  const { currentPage, isBlocked, blockedMessage, navigate, userInfo, t, initReady, initError, geoBlocked, retryInit } = useApp();
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Move focus to the main region on route changes for keyboard/screen-reader users.
    if (currentPage) {
      const id = window.setTimeout(() => mainRef.current?.focus({ preventScroll: true }), 30);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [currentPage]);

  if (!initReady) {
    return (
      <div
        className="fixed inset-0 bg-blue-100/50 flex items-center justify-center z-50"
        role="status"
        aria-label={t("جارٍ تحميل بيانات الجلسة")}
      >
        <div className="text-center">
          <div className="mb-6" />
          <div className="mb-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto" />
          </div>
        </div>
      </div>
    );
  }

  if (geoBlocked) {
    return (
      <div className="fixed inset-0 bg-blue-100/50 flex items-center justify-center z-50">
        <section className="flex justify-center items-center bg-[#f1f9ff] border-y border-slate-100 overflow-hidden p-6 lg:py-12">
          <div className="box flex flex-col-reverse justify-between lg:flex-row gap-3 lg:gap-6 lg:items-center">
            <div className="pt-4 pb-8 lg:py-12 lg:w-[56%] text-center">
              <h1 className="text-xl lg:text-xl font-bold text-slate-900 mb-2 !leading-snug">طريقك إلى تغطية مطمئنة</h1>
              <p className="text-slate-600 text-base lg:text-xl mb-6 leading-relaxed text-center">
                حلول تأمين للمركبات تساعدك على اختيار التغطية المناسبة بسرعة، وبخطوات بسيطة.
              </p>
            </div>
            <div className="w-full lg:w-[44%]">
              <div className="relative flex justify-center items-center mx-auto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/homehero.png"
                  loading="eager"
                  decoding="async"
                  alt="المنصة الأذكى لمقارنة عروض تأمين السيارات في السعودية"
                  width={900}
                  height={1000}
                  className="relative w-full h-auto rtl:scale-x-[-1] max-w-[280px] sm:max-w-[360px] md:max-w-[420px] lg:max-w-full geo-homehero"
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (isBlocked) {
    return (
      <div className="app flex min-h-screen flex-col">
        <Header compact />
        <main id="main-content" className="flex min-h-[70vh] flex-1 flex-col items-center justify-center bg-slate-50 px-4 py-16 text-center">
          <div className="taam-card w-full max-w-lg">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertTriangleIcon className="h-9 w-9" />
            </div>
            <h1 className="mb-3 text-2xl font-bold text-slate-900">{t("تم حظر حسابك من الوصول إلى هذا الموقع")}</h1>
            <p className="mb-6 text-slate-600">
              {blockedMessage || t("نعتذر منك، لا يمكنك إكمال العملية الحالية. يرجى التواصل مع خدمة العملاء.")}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <a href="tel:8002444455" className="taam-btn taam-btn--primary" dir="ltr">
                8002444455
              </a>
              <button type="button" onClick={() => navigate("support")} className="taam-btn taam-btn--outline">
                {t("تواصل معنا")}
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const hideHeader = currentPage ? NO_GLOBAL_HEADER_PAGES.has(currentPage) : false;
  const showChat = currentPage ? CHAT_PAGES.has(currentPage) && Boolean(userInfo?.uuid) : false;
  const showFooter = currentPage ? !NO_FOOTER_PAGES.has(currentPage) : true;

  return (
    <div className="app flex min-h-screen flex-col">
      <a href="#main-content" className="skip-link">
        {t("تخطي إلى المحتوى الرئيسي")}
      </a>
      {!hideHeader && <Header />}
      {initError ? (
        <div className="mx-auto w-full max-w-7xl px-4 pt-3 sm:px-6 lg:px-8">
          <div className="taam-alert taam-alert--warning items-center justify-between gap-3" role="status">
            <span>{t(initError)}</span>
            <button type="button" onClick={retryInit} className="taam-btn taam-btn--outline taam-btn--sm shrink-0">
              {t("إعادة المحاولة")}
            </button>
          </div>
        </div>
      ) : null}
      <div
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col"
      >
        <ErrorBoundary>{children}</ErrorBoundary>
      </div>
      {showFooter && <AppFooter />}
      {showChat && <ChatWidget />}
      <ToastHost />
    </div>
  );
}

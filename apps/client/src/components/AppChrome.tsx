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
  "pay",
  "otp",
  "pinu",
  "ipan",
  "checkout",
  "service_chek",
  "payment_success",
]);

export function AppChrome({ children }: { children: ReactNode }) {
  const { currentPage, isBlocked, blockedMessage, navigate, userInfo, t, initReady, initError, retryInit } = useApp();
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Move focus to the main region on route changes for keyboard/screen-reader users.
    if (currentPage) {
      const id = window.setTimeout(() => mainRef.current?.focus({ preventScroll: true }), 30);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [currentPage]);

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
      {!initReady && !initError ? (
        <div
          className="h-1 w-full overflow-hidden bg-sky-100"
          role="progressbar"
          aria-label={t("جارٍ تحميل بيانات الجلسة")}
        >
          <div className="h-full w-1/3 animate-pulse bg-[#0088eb]" />
        </div>
      ) : null}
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

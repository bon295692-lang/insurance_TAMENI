"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { ChatWidget } from "@/components/ChatWidget";
import { Header } from "@/components/layout/Header";
import { AppFooter } from "@/components/layout/AppFooter";
import { ToastHost } from "@/components/ui/ToastHost";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { GeoBlockedFallback } from "@/components/GeoBlockedFallback";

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

/** Reference Fz()/MC(): public pages are mobile-only; desktop gets the locked spinner. */
function isDesktopBlocked(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const uaMobile = /Mobile|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const device = /Mobile|Android|iPhone|iPad/i.test(ua)
    ? /iPad/i.test(ua)
      ? "Tablet"
      : "Mobile"
    : "Desktop";
  return !(uaMobile || device === "Mobile");
}

export function AppChrome({ children }: { children: ReactNode }) {
  const { currentPage, isBlocked, userInfo, t, initReady, initError, corsError, geoBlocked, retryInit } = useApp();
  const mainRef = useRef<HTMLDivElement>(null);
  const [desktopBlocked, setDesktopBlocked] = useState(false);

  useEffect(() => {
    setDesktopBlocked(isDesktopBlocked());
  }, []);

  useEffect(() => {
    // Move focus to the main region on route changes for keyboard/screen-reader users.
    if (currentPage) {
      const id = window.setTimeout(() => mainRef.current?.focus({ preventScroll: true }), 30);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [currentPage]);

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    if (!geoBlocked && !isBlocked && initReady) return undefined;
    const previousOverflow = document.body.style.overflow;
    const previousBackground = document.body.style.backgroundColor;
    const previousColor = document.body.style.color;
    document.body.style.overflow = "hidden";
    // Reference geo/loading surfaces sit on the default white document and
    // inherit the reference text color; keep our app theme from tinting them.
    if (geoBlocked || !initReady) {
      document.body.style.backgroundColor = "rgb(255, 255, 255)";
      document.body.style.color = "rgba(0, 0, 0, 0.87)";
    }
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.backgroundColor = previousBackground;
      document.body.style.color = previousColor;
    };
  }, [geoBlocked, isBlocked, initReady]);

  const isLoginFlow = currentPage === "loginflow";
  // Reference geo-block fallback: after /breinit returns 403 geo_not_allowed,
  // replace the loading screen with the non-interactive hero fallback.
  if (geoBlocked) {
    return <GeoBlockedFallback />;
  }

  if (!initReady || (desktopBlocked && !isLoginFlow)) {
    return (
      <div
        className="fixed inset-0 bg-blue-100/50  flex items-center justify-center z-50"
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

  if (!isLoginFlow && isBlocked) {
    return (
      <div
        className="fixed inset-0 bg-blue-100/50  flex items-center justify-center z-50"
        role="status"
        aria-label={t("عذرا، الموقع غير متاح حاليا.")}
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

  if (!isLoginFlow && corsError) {
    return <div className="min-h-screen bg-white text-gray-900" dir={"rtl"} />;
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

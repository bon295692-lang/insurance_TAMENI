"use client";

import type { ReactNode } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { ChatWidget } from "@/components/ChatWidget";
import { Header } from "@/components/layout/Header";
import { ToastHost } from "@/components/ui/ToastHost";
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

export function AppChrome({ children }: { children: ReactNode }) {
  const { currentPage, isBlocked, blockedMessage, navigate, userInfo } = useApp();

  if (isBlocked) {
    return (
      <div className="app">
        <Header compact />
        <main className="flex min-h-[70vh] flex-col items-center justify-center bg-slate-50 px-4 py-16 text-center">
          <div className="taam-card w-full max-w-lg">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertTriangleIcon className="h-9 w-9" />
            </div>
            <h1 className="mb-3 text-2xl font-bold text-slate-900">تم حظر حسابك من الوصول إلى هذا الموقع</h1>
            <p className="mb-6 text-slate-600">{blockedMessage || "نعتذر منك، لا يمكنك إكمال العملية الحالية. يرجى التواصل مع خدمة العملاء."}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <a href="tel:8002444455" className="taam-btn taam-btn--primary">
                8002444455
              </a>
              <button type="button" onClick={() => navigate("support")} className="taam-btn taam-btn--outline">
                تواصل معنا
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const hideHeader = currentPage ? NO_GLOBAL_HEADER_PAGES.has(currentPage) : false;
  const showChat = currentPage ? CHAT_PAGES.has(currentPage) && Boolean(userInfo?.uuid) : false;

  return (
    <div className="app">
      {!hideHeader && <Header />}
      {children}
      {showChat && <ChatWidget />}
      <ToastHost />
    </div>
  );
}

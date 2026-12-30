"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { CloseIcon, MenuIcon } from "@/components/ui/Icons";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { ROUTE_PATHS } from "@/lib/routes";

const PRODUCT_LINKS: { label: string; href: string }[] = [
  { label: "السيارات", href: ROUTE_PATHS.details },
  { label: "الصحي", href: ROUTE_PATHS.healthcare_step1 },
  { label: "الأخطاء الطبية", href: ROUTE_PATHS.support },
  { label: "العمالة المنزلية", href: ROUTE_PATHS.support },
  { label: "السفر", href: ROUTE_PATHS.support },
  { label: "أسطول السيارات", href: ROUTE_PATHS.support },
  { label: "الحماية والادخار", href: ROUTE_PATHS.support },
  { label: "نقل البضائع", href: ROUTE_PATHS.support },
  { label: "المنزل", href: ROUTE_PATHS.support },
];

const SUPPORT_LINKS: { label: string; href: string }[] = [
  { label: "تواصل معنا", href: ROUTE_PATHS.support },
  { label: "سياسة الخصوصية", href: ROUTE_PATHS.privacy },
  { label: "الشروط والأحكام", href: ROUTE_PATHS.privacy },
  { label: "مركز المساعدة", href: ROUTE_PATHS.support },
];

export function Header({ compact = false }: { compact?: boolean }) {
  const { navigate, isEnglish, toggleLanguage, t, currentPage } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const drawerRef = useFocusTrap<HTMLDivElement>(menuOpen, () => setMenuOpen(false));

  useEffect(() => {
    setMenuOpen(false);
  }, [currentPage]);

  const navigatePageHref = (href: string) => {
    if (href === ROUTE_PATHS.details) {
      navigate("/renew");
      return;
    }
    const key =
      href === ROUTE_PATHS.healthcare_step1
        ? "healthcare_step1"
        : href === ROUTE_PATHS.privacy
          ? "privacy"
          : href === ROUTE_PATHS.account
            ? "account"
            : "support";
    navigate(key);
  };

  return (
    <nav aria-label={t("التنقل الرئيسي")} className="site-header bg-white shadow-sm border-b border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {!compact && (
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="rounded-md p-2 text-[#0088eb] hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0088eb]"
                aria-label={menuOpen ? t("إغلاق القائمة") : t("فتح القائمة")}
                aria-expanded={menuOpen}
                aria-controls="mobile-nav"
              >
                {menuOpen ? (
                  <CloseIcon className="lucide lucide-x h-6 w-6" />
                ) : (
                  <MenuIcon className="lucide lucide-menu h-6 w-6" />
                )}
              </button>
            )}
            <Link
              href="/"
              onClick={(event) => {
                event.preventDefault();
                navigate("home");
              }}
              className="flex items-center gap-1 text-2xl font-bold text-[#0088eb] sm:text-3xl"
              aria-label={t("تامينى - الصفحة الرئيسية")}
            >
              <span className="flex items-center gap-2">{t("تامينى")}</span>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => navigate("account")}
              className="hidden rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0088eb] sm:inline-flex"
            >
              {t("حسابي")}
            </button>
            <button
              type="button"
              onClick={toggleLanguage}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 active:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0088eb]"
              aria-label={isEnglish ? "Switch to Arabic" : "Switch to English"}
              lang={isEnglish ? "ar" : "en"}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"
                />
              </svg>
              <span>{isEnglish ? "AR" : "EN"}</span>
            </button>
          </div>
        </div>
      </div>

      {menuOpen && (
        <div
          ref={drawerRef}
          id="mobile-nav"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-nav-title"
          tabIndex={-1}
          className="fixed inset-y-0 end-0 z-50 flex h-full max-h-[calc(100vh-4rem)] w-screen min-w-80 max-w-sm flex-col gap-0 overflow-y-auto border-s bg-slate-50 shadow-lg max-sm:top-16 sm:h-screen sm:w-fit"
        >
          <div className="flex w-full items-center justify-between px-4 pt-4 text-center sm:text-start">
            <h2 id="mobile-nav-title" className="text-h2">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-2xl font-bold text-primary"
                onClick={(event) => {
                  event.preventDefault();
                  setMenuOpen(false);
                  navigate("home");
                }}
              >
                <span className="flex items-center gap-2">{t("تامينى")}</span>
              </Link>
            </h2>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label={t("إغلاق القائمة")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0088eb]"
            >
              <CloseIcon className="h-6 w-6" />
            </button>
          </div>
          <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-auto py-4">
            <nav aria-label={t("قائمة المنتجات")} className="w-full">
              <div className="mb-4">
                <h3 className="px-4 text-sm font-bold text-gray-800">{t("المنتجات")}</h3>
                <div>
                  {PRODUCT_LINKS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        navigatePageHref(item.href);
                      }}
                      className="flex w-full items-center gap-2 px-4 py-2 text-start text-sm font-normal text-gray-700 transition-colors hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0088eb]"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-primary"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                          <path d="M20 13.5V15c0 .6-.2 1.1-.6 1.5-.4.4-.9.6-1.5.6H6.1c-1 0-1.8-.8-1.8-1.9v-1.3c0-.9.6-1.7 1.4-1.9l1.8-.6c.4-.1.8-.4 1-.8l.9-1.4c.5-.8 1.3-1.2 2.2-1.2h4.2c.6 0 1.2.2 1.7.6.3.2.6.6.8.9l1.1 1.8c.2.3.5.6.8.7l.8.4c.6.3 1 1 1 1.7Z" />
                        </svg>
                      </span>
                      <span>{t(item.label)}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="mb-4">
                <h3 className="px-4 text-sm font-bold text-gray-800">{t("الدعم")}</h3>
                <div>
                  {SUPPORT_LINKS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        navigatePageHref(item.href);
                      }}
                      className="flex w-full items-center gap-2 px-4 py-2 text-start text-sm font-normal text-gray-700 transition-colors hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0088eb]"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-primary"
                      >
                        <svg viewBox="0 0 13 8" width="10" height="10" fill="none">
                          <path
                            d="M1.25 1.375L6.5 6.625L11.75 1.375"
                            stroke="currentColor"
                            strokeWidth="1.3125"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                      <span>{t(item.label)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </nav>
          </div>
        </div>
      )}
    </nav>
  );
}

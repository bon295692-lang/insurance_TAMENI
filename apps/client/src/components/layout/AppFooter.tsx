"use client";

import { useApp } from "@/components/providers/AppProvider";
import { ROUTE_PATHS } from "@/lib/routes";

export function AppFooter() {
  const { navigate, t } = useApp();
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer mt-auto">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:px-8">
        <div className="site-footer__grid">
          <div>
            <p className="text-xl font-bold text-primary">{t("تامينى")}</p>
            <p className="mt-2 max-w-sm text-sm leading-7 text-slate-600">
              {t("المنصة الأذكى لمقارنة عروض تأمين السيارات في السعودية")}
            </p>
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t("المنتجات")}</h2>
            <div className="mt-2 flex flex-col items-start gap-1">
              <button type="button" className="site-footer__link" onClick={() => navigate("details")}>
                {t("تأمين السيارات")}
              </button>
              <button type="button" className="site-footer__link" onClick={() => navigate("healthcare_step1")}>
                {t("التأمين الصحي")}
              </button>
              <button type="button" className="site-footer__link" onClick={() => navigate("support")}>
                {t("خدمات أخرى")}
              </button>
            </div>
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t("الدعم")}</h2>
            <div className="mt-2 flex flex-col items-start gap-1">
              <button type="button" className="site-footer__link" onClick={() => navigate("support")}>
                {t("تواصل معنا")}
              </button>
              <button type="button" className="site-footer__link" onClick={() => navigate("account")}>
                {t("حسابي")}
              </button>
              <button type="button" className="site-footer__link" onClick={() => navigate("privacy")}>
                {t("سياسة الخصوصية")}
              </button>
              <a href="tel:8002444455" className="site-footer__link" dir="ltr">
                8002444455
              </a>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <p>© {year} {t("تامينى")} — {t("جميع الحقوق محفوظة")}</p>
          <p>{t("الأسعار المعروضة تقديرية وتخضع لشروط شركة التأمين")}</p>
        </div>
      </div>
    </footer>
  );
}

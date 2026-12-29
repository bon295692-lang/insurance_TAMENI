"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { PLUS_OFFERS } from "@/lib/mock-data";
import {
  buildSelectedInsurance,
  getMotorAppData,
  isValidMotorAppData,
  saveSelectedInsurance,
} from "@/lib/app-data";
import type { InsurerOffer, OfferOption, SelectedInsurance } from "@/lib/types";

const CURRENCY_PATH =
  "M1085.73,895.8c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.33v-135.2l292.27-62.11c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.27V66.13c-50.67,28.45-95.67,66.32-132.25,110.99v403.35l-132.25,28.11V0c-50.67,28.44-95.67,66.32-132.25,110.99v525.69l-295.91,62.88c-20.06,44.47-33.33,92.75-38.42,143.37l334.33-71.05v170.26l-358.3,76.14c-20.06,44.47-33.32,92.75-38.4,143.37l375.04-79.7c30.53-6.35,56.77-24.4,73.83-49.24l68.78-101.97v-.02c7.14-10.55,11.3-23.27,11.3-36.97v-149.98l132.25-28.11v270.4l424.53-90.28Z";

function CurrencyIcon({ className = "inline-block w-6 h-6 align-middle fill-action-600" }: { className?: string }) {
  return (
    <svg viewBox="0 0 1300 1200" className={className} aria-hidden="true">
      <path d={CURRENCY_PATH} />
    </svg>
  );
}

function ArrowRightIcon({ className = "lucide lucide-arrow-right h-4 w-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function ClockIcon({ className }: { className: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 6v6l4 2" />
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
}

function ShieldIcon({ className }: { className: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
    </svg>
  );
}

function SlidersIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-sliders-horizontal h-4 w-4" aria-hidden="true">
      <path d="M10 5H3" />
      <path d="M12 19H3" />
      <path d="M14 3v4" />
      <path d="M16 17v4" />
      <path d="M21 12h-9" />
      <path d="M21 19h-5" />
      <path d="M21 5h-7" />
      <path d="M8 10v4" />
      <path d="M8 12H3" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-star h-3 w-3 fill-current" aria-hidden="true">
      <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
    </svg>
  );
}

function ChevronDown({ className }: { className: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function TruckIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-truck h-3.5 w-3.5 text-slate-400" aria-hidden="true">
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
      <path d="M15 18H9" />
      <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
      <circle cx="17" cy="18" r="2" />
      <circle cx="7" cy="18" r="2" />
    </svg>
  );
}

function CheckIcon({ className }: { className: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-external-link h-4 w-4" aria-hidden="true">
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  );
}

const OFFER_META: Record<string, { rating: string; minutes: string; badge?: string; hero?: boolean }> = {
  "ميدغلف السعودية": { rating: "4.1", minutes: "5 دقائق", badge: "أقل سعر متاح" },
  "بروج للتأمين التعاوني": { rating: "4.2", minutes: "10 دقائق", badge: "الأكثر طلباً - موصى به", hero: true },
  "ليڤا للتأمين": { rating: "4.3", minutes: "15 دقائق" },
  "سلامة للتأمين": { rating: "4.4", minutes: "20 دقائق" },
  "التعاونية": { rating: "4.5", minutes: "5 دقائق" },
};

const ORDER = ["ميدغلف السعودية", "بروج للتأمين التعاوني", "ليڤا للتأمين", "سلامة للتأمين", "التعاونية"];

const PLAN_TABS = [
  { label: "ضد الغير", price: "740" },
  { label: "ضد الغير بلس", price: "1,600", active: true },
  { label: "أضرار المركبة بلس", price: "1,792" },
  { label: "الشامل", price: "2,160" },
];

function formatNumber(value: number) {
  return Math.round(value).toLocaleString("en-US");
}

export function PlusServicePage() {
  const { navigate, sendPageNavigation, submitBookingUpdate, ensureApplication, updateApplication, hydrated, showToast } = useApp();
  const [checked, setChecked] = useState(false);
  const [carValue, setCarValue] = useState(50000);
  const [seconds, setSeconds] = useState(300);
  const [optionChecks, setOptionChecks] = useState<Record<string, boolean>>({});
  const [sort, setSort] = useState<"lowest" | "highest" | "rating" | "deductible">("lowest");
  const [maxPrice, setMaxPrice] = useState(8000);
  const [companies, setCompanies] = useState<string[]>([]);
  const [loadingCompany, setLoadingCompany] = useState<string | null>(null);

  useEffect(() => {
    sendPageNavigation("قائمة الأسعار - بلس");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!hydrated) return;
    const data = getMotorAppData();
    if (!isValidMotorAppData(data)) {
      navigate("home", { replace: true });
      return;
    }
    const estimated = Number.parseInt(String(data.EstimatedValue || "0"), 10);
    setCarValue(Math.max(50000, Number.isFinite(estimated) && estimated > 0 ? estimated : 50000));
    setChecked(true);
  }, [hydrated, navigate]);

  useEffect(() => {
    if (seconds <= 0) return;
    const interval = window.setInterval(() => {
      setSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [seconds]);

  const timerLabel = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  const offers = useMemo<InsurerOffer[]>(() => {
    const list = PLUS_OFFERS.map((offer) => ({
      ...offer,
      price: Math.round(carValue * Number(offer.basePrice)),
      options: offer.options.map((option) => ({ ...option })),
    }));
    return list.sort((a, b) => ORDER.indexOf(a.compname) - ORDER.indexOf(b.compname));
  }, [carValue]);

  const isChecked = useCallback(
    (offer: InsurerOffer, index: number, option: OfferOption) => {
      const key = `${offer.compname}_${index}`;
      return optionChecks[key] ?? option.checked;
    },
    [optionChecks],
  );

  const computeTotal = useCallback(
    (offer: InsurerOffer) => {
      let total = offer.price;
      offer.options.forEach((option, index) => {
        if (isChecked(offer, index, option)) total += Number(option.price || 0);
      });
      return total;
    },
    [isChecked],
  );

  const visibleOffers = useMemo(() => {
    let list = [...offers];
    if (companies.length > 0) list = list.filter((offer) => companies.includes(offer.compname));
    list = list.filter((offer) => computeTotal(offer) <= maxPrice);
    return list.sort((a, b) => {
      if (sort === "highest") return b.price - a.price;
      if (sort === "rating") return Number(OFFER_META[b.compname]?.rating ?? 0) - Number(OFFER_META[a.compname]?.rating ?? 0);
      if (sort === "deductible") return a.options.length - b.options.length;
      const byPrice = a.price - b.price;
      if (byPrice !== 0) return byPrice;
      return ORDER.indexOf(a.compname) - ORDER.indexOf(b.compname);
    });
  }, [offers, companies, maxPrice, sort, computeTotal]);

  const buyOffer = async (offer: InsurerOffer) => {
    if (loadingCompany) return;
    setLoadingCompany(offer.compname);
    try {
      const total = computeTotal(offer);
      const selectedOptions = offer.options
        .map((option, index) => ({ ...option, checked: isChecked(offer, index, option) }))
        .filter((option) => option.checked);
      const value: SelectedInsurance = buildSelectedInsurance(offer, total, selectedOptions, carValue, "plus");
      saveSelectedInsurance(value);
      ensureApplication("motor");
      updateApplication({
        product: "motor",
        status: "offer_selected",
        companyName: offer.compname,
        companyLogo: offer.logo,
        productTitle: "ضد الغير بلس",
        insuranceType: "plus",
        amount: total,
        stage: "selection",
      });
      await submitBookingUpdate({
        type: "booking_form_submitted",
        formData: {
          step: "insurance_selection_plus",
          totalPrice: total,
          carValue,
          insuranceType: "plus",
          timestamp: new Date().toISOString(),
          compname: offer.compname,
          basePrice: offer.price,
        },
      });
      navigate("pay");
    } catch {
      showToast("تعذر حفظ العرض المحدد. يرجى المحاولة مرة أخرى.", "error");
    } finally {
      setLoadingCompany(null);
    }
  };

  if (!checked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <span className="taam-spinner" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 pb-16" dir="rtl" role="main">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <button
            className="flex items-center gap-1.5 text-sm font-bold text-primary-700 transition-colors hover:text-primary-900"
            type="button"
            onClick={() => navigate("details")}
          >
            <ArrowRightIcon />
            الرجوع
          </button>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <ClockIcon className="lucide lucide-clock h-4 w-4 text-orange-500" />
            <span>العروض تنتهي بعد</span>
            <span className="font-bold text-primary-700">{timerLabel}</span>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-4 sm:py-6">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="min-w-0 xl:col-span-2">
            <div className="mb-4">
              <div className="flex w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
                {PLAN_TABS.map((tab) => (
                  <button
                    key={tab.label}
                    className={`inline-flex min-w-fit flex-none flex-col items-center justify-center rounded-lg px-3 py-2 text-sm font-bold transition-all sm:min-w-0 sm:flex-1 ${
                      tab.active ? "bg-white text-primary-700 shadow-sm" : "text-slate-500 hover:bg-white/70"
                    }`}
                    type="button"
                  >
                    <span>{tab.label}</span>
                    <span className="text-md text-slate-400">{tab.price}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-4 flex items-center justify-between gap-2 rounded-lg bg-green-600 p-4 text-white">
              <div className="flex items-center gap-2">
                <span className="text-lg">👏</span>
                <span className="text-sm font-medium">مبروك عليك خصم يبدأ من 10% نتيجة قيادتك الآمنة + خصم تأميني 20%</span>
              </div>
              <ShieldIcon className="lucide lucide-shield h-5 w-5 shrink-0" />
            </div>

            <div className="mb-3 flex items-center justify-between xl:hidden">
              <p className="text-lg font-bold text-slate-900">
                <span className="font-extrabold text-primary-700">{visibleOffers.length}</span> عرض متاح
              </p>
              <div className="flex items-center gap-2">
                <span className="text-md rounded-full bg-slate-100 px-2.5 py-1 text-slate-500">السعر: الأقل</span>
                <button className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-700 shadow-sm" type="button">
                  <SlidersIcon />
                  تصفية
                </button>
              </div>
            </div>

            <div className="mb-4 hidden items-center justify-between xl:flex">
              <p className="text-xl font-bold text-slate-900">
                <span className="font-extrabold text-primary-700">{visibleOffers.length}</span> عرض متاح
              </p>
              <span className="text-md rounded-full bg-slate-100 px-3 py-1.5 text-slate-500">السعر: الأقل</span>
            </div>

            <div className="space-y-3">
              {visibleOffers.map((offer) => {
                const meta = OFFER_META[offer.compname] ?? { rating: "", minutes: "" };
                const total = computeTotal(offer);
                const monthly = Math.ceil(total / 12);
                return (
                  <article key={offer.id} className={`overflow-hidden rounded-2xl border bg-white shadow-md transition-all duration-300 ${meta.hero ? "border-primary-300 ring-1 ring-primary-100" : "border-slate-200"}`}>
                    {meta.badge ? (
                      <div className={`px-4 py-1.5 text-center text-md font-bold text-white ${meta.hero ? "bg-gradient-to-r from-orange-500 to-amber-500" : "bg-gradient-to-r from-emerald-500 to-green-500"}`}>{meta.badge}</div>
                    ) : null}
                    <div className="px-3 py-3 sm:px-4 sm:py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-white p-1 sm:h-12 sm:w-12">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={offer.logo} alt={`شعار ${offer.compname}`} loading="lazy" className="h-full w-full max-w-full object-contain" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-bold leading-5 text-slate-900 sm:text-base">{offer.compname}</h3>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="text-md inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">ضد الغير بلس</span>
                            <div className="text-md flex items-center gap-0.5 font-semibold text-amber-600">
                              <StarIcon />
                              {meta.rating}
                            </div>
                          </div>
                        </div>
                        <ChevronDown className="lucide lucide-chevron-down hidden h-5 w-5 shrink-0 rotate-180 text-slate-300 lg:block" />
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2 text-md text-slate-500 sm:gap-3">
                        <span className="inline-flex items-center gap-1">
                          <ClockIcon className="lucide lucide-clock h-3.5 w-3.5 text-slate-400" />
                          تفعيل {meta.minutes}
                        </span>
                        <span className="hidden text-slate-200 sm:inline">|</span>
                        <span className="inline-flex items-center gap-1">
                          <TruckIcon />
                          مزايا إضافية
                        </span>
                        <span className="hidden text-slate-200 sm:inline">|</span>
                        <span className="inline-flex items-center gap-1">
                          <ShieldIcon className="lucide lucide-shield h-3.5 w-3.5 text-slate-400" />
                          حماية موسعة
                        </span>
                        {meta.hero ? (
                          <>
                            <span className="hidden text-slate-200 sm:inline">|</span>
                            <span className="font-semibold text-primary-700">تأمينكم هيرو</span>
                          </>
                        ) : null}
                      </div>

                      <div className="mt-3">
                        <p className="text-md mb-2 font-bold text-slate-500">المزايا الإضافية</p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {offer.options.map((option, index) => (
                            <label
                              key={option.id}
                              htmlFor={`card_${offer.compname}_${index}`}
                              className="text-md flex cursor-pointer items-start justify-between gap-2 rounded-lg border border-slate-100 bg-white p-2.5 text-slate-700"
                            >
                              <span className="inline-flex min-w-0 items-start gap-2">
                                <input
                                  type="checkbox"
                                  id={`card_${offer.compname}_${index}`}
                                  checked={isChecked(offer, index, option)}
                                  onChange={() => {
                                    const key = `${offer.compname}_${index}`;
                                    setOptionChecks((prev) => ({ ...prev, [key]: !(prev[key] ?? option.checked) }));
                                  }}
                                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-primary-700"
                                />
                                <span className="leading-5">{option.label}</span>
                              </span>
                              <span className="shrink-0 whitespace-nowrap font-bold text-primary-700">
                                {formatNumber(option.price)} <CurrencyIcon />
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-xl font-extrabold text-primary-700 sm:text-2xl">{formatNumber(total)}</span>
                              <CurrencyIcon />
                              <span className="text-md font-medium text-slate-500">/ سنوياً</span>
                            </div>
                            <p className="text-md mt-0.5 text-slate-400">
                              تقريبا {monthly} <CurrencyIcon /> / شهرياً
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              className="text-md inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary-700 px-4 font-bold text-white shadow-sm transition-colors hover:bg-primary-800 sm:h-11 sm:flex-none sm:px-6 sm:text-sm"
                              type="button"
                              onClick={() => buyOffer(offer)}
                              disabled={loadingCompany === offer.compname}
                            >
                              <CheckIcon className="lucide lucide-check hidden h-4 w-4 sm:block" />
                              اشترِ الآن
                            </button>
                            <button className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 sm:h-11 sm:w-11" type="button">
                              <ChevronDown className="lucide lucide-chevron-down h-5 w-5 rotate-90" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-3 py-3 sm:gap-3 sm:px-4">
                      <button className="text-md inline-flex items-center gap-1.5 font-bold text-primary-700 transition-colors hover:text-primary-900 sm:text-sm" type="button">
                        <ExternalLinkIcon />
                        عرض كل التفاصيل
                      </button>
                      <button
                        className="text-md inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary-700 px-5 font-bold text-white shadow-sm transition-colors hover:bg-primary-800 disabled:bg-slate-400 sm:h-11 sm:px-8 sm:text-sm"
                        type="button"
                        onClick={() => buyOffer(offer)}
                        disabled={loadingCompany === offer.compname}
                      >
                        <CheckIcon className="lucide lucide-check h-4 w-4" />
                        أكمل الشراء
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mt-8 flex justify-center">
              <button className="flex items-center gap-2 text-sm font-bold text-primary-700 transition-colors hover:text-primary-900" type="button" onClick={() => navigate("details")}>
                الرجوع
              </button>
            </div>
          </div>

          <aside className="hidden flex-col gap-4 xl:flex">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">معلومات المركبة</h3>
              <div className="mb-4 overflow-hidden rounded-lg border-2 border-primary-100">
                <div className="flex items-center justify-between bg-primary-50 px-3 py-2.5">
                  <span className="text-md text-slate-500">القيمة التقديرية</span>
                  <span className="text-lg font-extrabold text-primary-700">{formatNumber(carValue)} </span>
                </div>
                <div className="flex items-center justify-between border-t border-primary-100 px-3 py-2.5">
                  <span className="text-md text-slate-500">نوع التأمين</span>
                  <span className="text-sm font-bold text-slate-900">ضد الغير بلس</span>
                </div>
              </div>
              <div className="space-y-2.5 text-md">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">طريقة الإصلاح</span>
                  <span className="font-bold text-slate-900">حسب العرض</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">العروض المتاحة</span>
                  <span className="font-bold text-slate-900">{visibleOffers.length}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">الترتيب و التصنيف</h3>
              <div className="mb-4">
                <span className="text-md mb-2 block text-slate-500">ترتيب حسب</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: "lowest", label: "السعر: الأقل" },
                    { key: "highest", label: "السعر: الأعلى" },
                    { key: "rating", label: "التقييم" },
                    { key: "deductible", label: "التحمل: الأقل" },
                  ].map((item) => (
                    <button
                      key={item.key}
                      className={`text-md rounded-lg border px-3 py-1.5 font-bold transition-colors ${
                        sort === item.key ? "border-primary-700 bg-primary-700 text-white" : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                      }`}
                      type="button"
                      onClick={() => setSort(item.key as typeof sort)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mb-4">
                <label htmlFor="maxPriceDesktop" className="text-md mb-1.5 block text-slate-500">
                  الحد الأقصى للسعر: <span className="font-bold text-primary-700">{formatNumber(maxPrice)}</span>
                </label>
                <input
                  id="maxPriceDesktop"
                  type="range"
                  min="500"
                  max="8000"
                  step="100"
                  className="w-full accent-primary-700"
                  value={maxPrice}
                  onChange={(event) => setMaxPrice(Number(event.target.value))}
                />
              </div>
              <div className="mb-3">
                <span className="text-md mb-1.5 block text-slate-500">شركة التأمين</span>
                <div className="max-h-72 space-y-1 overflow-auto pr-1">
                  {offers.map((offer) => (
                    <label key={offer.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-50">
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 rounded border-slate-300 text-primary-700"
                        checked={companies.includes(offer.compname)}
                        onChange={(event) =>
                          setCompanies((prev) =>
                            event.target.checked ? [...prev, offer.compname] : prev.filter((name) => name !== offer.compname),
                          )
                        }
                      />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={offer.logo} alt={offer.compname} className="h-5 w-5 rounded object-contain" />
                      <span className="text-md text-slate-900">{offer.compname}</span>
                    </label>
                  ))}
                </div>
              </div>
              <button
                className="text-md w-full py-1 font-bold text-primary-700 hover:underline"
                type="button"
                onClick={() => {
                  setCompanies([]);
                  setMaxPrice(8000);
                  setSort("lowest");
                }}
              >
                إعادة تعيين الفلاتر
              </button>
            </div>

            <div className="rounded-xl border border-blue-200 bg-gradient-to-l from-blue-50 to-indigo-50 p-4 transition-shadow hover:shadow-md">
              <p className="text-base font-bold text-blue-900">تأمينكم هيرو</p>
              <p className="text-md mt-1 text-blue-700">مزايا إضافية بسعر أفضل</p>
              <p className="text-md mt-2 text-blue-600">تعرف على المزيد ←</p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

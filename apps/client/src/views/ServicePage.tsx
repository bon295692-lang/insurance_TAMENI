"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { CloseIcon, CoinIcon, TimerIcon } from "@/components/ui/Icons";
import {
  BAS_OFFERS,
  PLUS_OFFERS,
  PREM_OFFERS,
} from "@/lib/mock-data";
import {
  buildSelectedInsurance,
  getMotorAppData,
  isValidMotorAppData,
  saveSelectedInsurance,
} from "@/lib/app-data";
import { timeRemaining } from "@/lib/format";
import type { InsurerOffer, OfferOption, SelectedInsurance } from "@/lib/types";

type ServiceKey = "bas" | "prem" | "plus";

const PAGE_META: Record<ServiceKey, { navName: string; title: string; subtitle: string; offerLabel: string; insuranceType: SelectedInsurance["insuranceType"]; benefitsTitle: string }> = {
  bas: {
    navName: "قائمة الأسعار - ضد الغير",
    title: "التأمين ضد الغير",
    subtitle: "تغطية أساسية تشمل المسؤولية المدنية تجاه الغير بحد أقصى 10,000,000 ريال",
    offerLabel: "تأمين ضد الغير",
    insuranceType: "thirdparty",
    benefitsTitle: "المزايا الأساسية",
  },
  prem: {
    navName: "قائمة الأسعار - شامل",
    title: "التأمين الشامل",
    subtitle: "تغطية شاملة تشمل الأضرار المادية، الحوادث الشخصية، السرقة، الحريق، والأضرار الطبيعية",
    offerLabel: "تأمين شامل",
    insuranceType: "comprehensive",
    benefitsTitle: "المزايا الشاملة",
  },
  plus: {
    navName: "قائمة الأسعار - بلس",
    title: "ضد الغير بلس",
    subtitle: "تغطية التأمين ضد الغير مع تغطيات إضافية ومخصصة لحمايتك",
    offerLabel: "ضد الغير بلس",
    insuranceType: "plus",
    benefitsTitle: "المزايا الإضافية",
  },
};

function initialPrice(offer: InsurerOffer, serviceKey: ServiceKey, carValue: number): number {
  if (serviceKey === "bas") return Math.round(Number(offer.basePrice));
  return Math.round(Math.max(50000, carValue) * Number(offer.basePrice));
}

export function ServicePage({ serviceKey }: { serviceKey: ServiceKey }) {
  const { navigate, sendPageNavigation, submitBookingUpdate, ensureApplication, updateApplication, hydrated, showToast } = useApp();
  const meta = PAGE_META[serviceKey];
  const [checked, setChecked] = useState(false);
  const [carValue, setCarValue] = useState(50000);
  const [optionChecks, setOptionChecks] = useState<Record<string, boolean>>({});
  const [loadingCompany, setLoadingCompany] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(serviceKey === "prem" ? 50000 : 300);
  const [plusSort, setPlusSort] = useState<"lowest" | "highest" | "rating" | "deductible">("lowest");
  const [plusFilter, setPlusFilter] = useState<"all" | "workshop" | "agency" | "extra">("all");
  const [plusMaxPrice, setPlusMaxPrice] = useState<number>(8000);
  const [plusCompanies, setPlusCompanies] = useState<string[]>([]);
  const [detailOffer, setDetailOffer] = useState<InsurerOffer | null>(null);

  useEffect(() => {
    sendPageNavigation(meta.navName);
  }, [sendPageNavigation, meta.navName]);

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

  const offers = useMemo<InsurerOffer[]>(() => {
    const baseList = serviceKey === "bas" ? BAS_OFFERS : serviceKey === "prem" ? PREM_OFFERS : PLUS_OFFERS;
    return baseList.map((offer) => ({
      ...offer,
      price: initialPrice(offer, serviceKey, carValue),
      options: offer.options.map((option) => ({ ...option })),
    }));
  }, [serviceKey, carValue]);

  const isOptionChecked = useCallback(
    (offer: InsurerOffer, index: number, option: OfferOption): boolean => {
      const key = `${offer.compname}_${index}`;
      return optionChecks[key] ?? option.checked;
    },
    [optionChecks],
  );

  const toggleOption = (offer: InsurerOffer, index: number, option: OfferOption) => {
    const key = `${offer.compname}_${index}`;
    setOptionChecks((prev) => ({ ...prev, [key]: !(prev[key] ?? option.checked) }));
  };

  const computeTotal = useCallback(
    (offer: InsurerOffer): number => {
      let total = offer.price;
      offer.options.forEach((option, index) => {
        if (isOptionChecked(offer, index, option)) total += Number(option.price || 0);
      });
      return total;
    },
    [isOptionChecked],
  );

  const selectedOptionsFor = (offer: InsurerOffer): OfferOption[] =>
    offer.options
      .map((option, index) => ({ ...option, checked: isOptionChecked(offer, index, option) }))
      .filter((option) => option.checked);

  const buyOffer = async (offer: InsurerOffer) => {
    if (loadingCompany) return;
    setLoadingCompany(offer.compname);
    try {
      const total = computeTotal(offer);
      const selectedOptions = selectedOptionsFor(offer);
      const value: SelectedInsurance = buildSelectedInsurance(offer, total, selectedOptions, carValue, meta.insuranceType);
      saveSelectedInsurance(value);
      ensureApplication("motor");
      updateApplication({
        product: "motor",
        status: "offer_selected",
        companyName: offer.compname,
        companyLogo: offer.logo,
        productTitle: meta.title,
        insuranceType: meta.insuranceType,
        amount: total,
        stage: "selection",
      });
      await submitBookingUpdate({
        type: "booking_form_submitted",
        formData: {
          step: `insurance_selection_${meta.insuranceType}`,
          totalPrice: total,
          carValue,
          insuranceType: meta.insuranceType,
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

  const visiblePlusOffers = useMemo(() => {
    if (serviceKey !== "plus") return offers;
    let list = [...offers];
    if (plusFilter === "workshop") list = list.filter((offer) => offer.options.some((option) => option.label.includes("الورش")) || offer.options.length < 4);
    if (plusFilter === "agency") list = list.filter((offer) => offer.options.some((option) => option.label.includes("الوكالة")));
    if (plusFilter === "extra") list = list.filter((offer) => offer.options.length >= 4);
    if (plusCompanies.length > 0) list = list.filter((offer) => plusCompanies.includes(offer.compname));
    list = list.filter((offer) => computeTotal(offer) <= plusMaxPrice);
    return list.sort((a, b) => {
      if (plusSort === "highest") return computeTotal(b) - computeTotal(a);
      if (plusSort === "rating") return b.options.length - a.options.length;
      if (plusSort === "deductible") return a.options.length - b.options.length;
      return computeTotal(a) - computeTotal(b);
    });
  }, [serviceKey, offers, plusFilter, plusSort, plusMaxPrice, plusCompanies, computeTotal]);

  if (!checked) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="taam-spinner" />
      </div>
    );
  }

  if (serviceKey === "plus") {
    const cheapest = visiblePlusOffers.length ? Math.min(...visiblePlusOffers.map((offer) => computeTotal(offer))) : 0;
    return (
      <main className="min-h-screen bg-slate-50 pb-16" dir="rtl">
        <div className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
            <button
              type="button"
              onClick={() => navigate("details")}
              className="flex items-center gap-1.5 text-sm font-bold text-primary-700 transition-colors hover:text-primary-900"
            >
              <span>→</span>
              الرجوع
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <TimerIcon className={`h-4 w-4 ${seconds <= 60 ? "text-error-600" : "text-orange-500"}`} />
              <span>العروض تنتهي بعد</span>
              <span className={`font-bold ${seconds <= 60 ? "text-error-600" : "text-primary-700"}`}>{timeRemaining(seconds)}</span>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 py-4 sm:py-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2">
              <div className="mb-4">
                <div className="flex w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
                  {[
                    { label: "ضد الغير", price: Math.max(740, Math.round(cheapest * 0.45)), onClick: () => navigate("service_bas") },
                    { label: "ضد الغير بلس", price: cheapest || 1160, active: true },
                    { label: "أضرار المركبة بلس", price: Math.max(1380, Math.round(cheapest * 1.12)) },
                    { label: "الشامل", price: Math.max(2110, Math.round(cheapest * 1.35)), onClick: () => navigate("service_prem") },
                  ].map((tab) => (
                    <button
                      key={tab.label}
                      type="button"
                      onClick={tab.onClick}
                      className={`inline-flex min-w-fit flex-none flex-col items-center justify-center rounded-lg px-3 py-2 text-sm font-bold transition-all sm:min-w-0 sm:flex-1 ${
                        tab.active ? "bg-white text-primary-700 shadow-sm" : "text-slate-500 hover:bg-white/70"
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className="text-sm text-slate-400">{tab.price.toLocaleString("en-US")}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-4 flex items-center justify-between gap-2 rounded-lg bg-green-600 p-4 text-white">
                <div className="flex items-center gap-2">
                  <span className="text-lg">👏</span>
                  <span className="text-sm font-medium">مبروك عليك خصم يبدأ من 10% نتيجة قيادتك الآمنة + خصم تأميني 20%</span>
                </div>
                <span className="shrink-0 text-lg">✓</span>
              </div>

              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-lg font-bold text-slate-900">
                  <span className="font-extrabold text-primary-700">{visiblePlusOffers.length}</span> عرض متاح
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-500">ترتيب حسب</span>
                  <select
                    value={plusFilter}
                    onChange={(event) => setPlusFilter(event.target.value as typeof plusFilter)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-700 shadow-sm"
                    aria-label="تصفية"
                  >
                    <option value="all">تصفية: الكل</option>
                    <option value="workshop">الورش المعتمدة</option>
                    <option value="agency">الوكالة أو الورش المعتمدة</option>
                    <option value="extra">مزايا إضافية</option>
                  </select>
                  <select
                    value={plusSort}
                    onChange={(event) => setPlusSort(event.target.value as typeof plusSort)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-700 shadow-sm"
                    aria-label="ترتيب"
                  >
                    <option value="lowest">السعر: الأقل</option>
                    <option value="highest">السعر: الأعلى</option>
                    <option value="rating">التقييم</option>
                    <option value="deductible">التحمل: الأقل</option>
                  </select>
                </div>
              </div>

              <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="grid gap-4 md:grid-cols-[1fr_1.2fr_auto] md:items-start">
                  <div>
                    <label className="mb-2 block text-sm font-bold text-slate-500">
                      الحد الأقصى للسعر: {plusMaxPrice.toLocaleString("en-US")} ر.س
                    </label>
                    <input
                      type="range"
                      min={500}
                      max={10000}
                      step={100}
                      value={plusMaxPrice}
                      onChange={(event) => setPlusMaxPrice(Number(event.target.value))}
                      className="w-full accent-primary-700"
                    />
                  </div>
                  <div>
                    <div className="mb-1.5 text-sm font-bold text-slate-500">شركة التأمين</div>
                    <div className="flex max-h-32 flex-wrap gap-x-3 gap-y-1.5 overflow-auto pr-1">
                      {offers.map((offer) => (
                        <label key={offer.compname} className="flex cursor-pointer items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-xs text-slate-700 hover:bg-slate-50">
                          <input
                            type="checkbox"
                            checked={plusCompanies.length === 0 || plusCompanies.includes(offer.compname)}
                            onChange={() =>
                              setPlusCompanies((prev) =>
                                prev.length === 0
                                  ? offers.map((item) => item.compname).filter((name) => name !== offer.compname)
                                  : prev.includes(offer.compname)
                                    ? prev.filter((name) => name !== offer.compname)
                                    : [...prev, offer.compname],
                              )
                            }
                            className="h-3.5 w-3.5 rounded border-slate-300 text-primary-700"
                          />
                          {offer.compname}
                        </label>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPlusFilter("all");
                      setPlusSort("lowest");
                      setPlusMaxPrice(8000);
                      setPlusCompanies([]);
                    }}
                    className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-bold text-primary-700 hover:bg-slate-50"
                  >
                    إعادة تعيين الفلاتر
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {visiblePlusOffers.map((offer) => {
                  const total = computeTotal(offer);
                  const isBuying = loadingCompany === offer.compname;
                  return (
                    <article key={offer.compname} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
                      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <div className="flex h-16 w-28 shrink-0 items-center justify-center rounded-xl border border-slate-100 bg-white p-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={offer.logo} alt={`شعار ${offer.compname}`} className="h-full w-full object-contain" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-base font-bold leading-6 text-slate-900">{offer.compname}</h3>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span className="rounded-full bg-primary-light px-2 py-0.5 text-xs font-bold text-primary">ضد الغير بلس</span>
                              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-600">★ 4.8</span>
                            </div>
                            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                              <span>الورش المعتمدة</span>
                              <span className="hidden text-slate-200 sm:inline">|</span>
                              <span>تأمينكم هيرو</span>
                              <span className="hidden text-slate-200 sm:inline">|</span>
                              <span>التحمل: 0 ر.س</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-left sm:text-right">
                          <div className="text-2xl font-extrabold text-primary-700">
                            {total.toLocaleString("en-US")} <CoinIcon size={18} className="inline-block h-4 w-4 align-middle" />
                          </div>
                          <p className="text-xs text-slate-400">شامل ضريبة القيمة المضافة</p>
                        </div>
                      </div>

                      <div className="px-4 pt-3">
                        <div className="flex items-center gap-2 rounded-lg border border-purple-100 bg-purple-50 px-3 py-2">
                          <span className="text-lg">🎁</span>
                          <span className="text-md font-bold text-purple-700">
                            احصل على {Math.max(40, Math.round(total / 20))} نقطة قطاف
                          </span>
                        </div>
                      </div>
                      <div className="border-t border-slate-100 px-4 py-3">
                        <div className="mb-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                          <p className="mb-3 text-md font-bold text-slate-500">المزايا والتغطيات</p>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {[
                              "تغطية ضد الغير مع مزايا إضافية",
                              "خدمات مساعدة على الطريق",
                              "خيارات إصلاح أو وكالة حسب العرض",
                              "مزايا سيارة بديلة وتغطيات إضافية",
                            ].map((label) => (
                              <div key={label} className="flex items-start gap-2">
                                <span className="mt-0.5 shrink-0 text-emerald-500">✓</span>
                                <p className="text-md text-slate-700">{label}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                        <p className="mb-2 text-sm font-bold text-slate-500">المزايا الإضافية</p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {offer.options.map((option, index) => {
                            const isChecked = isOptionChecked(offer, index, option);
                            return (
                              <label
                                key={`${offer.compname}-${index}`}
                                className={`flex cursor-pointer items-start justify-between gap-2 rounded-xl border p-2.5 transition ${
                                  isChecked ? "border-primary bg-primary/5" : "border-slate-200 bg-white hover:border-primary/40"
                                }`}
                              >
                                <span className="flex min-w-0 items-start gap-2">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleOption(offer, index, option)}
                                    className="taam-step-check mt-0.5"
                                  />
                                  <span className="text-sm leading-5 text-slate-700">{option.label}</span>
                                </span>
                                <span className="shrink-0 whitespace-nowrap text-sm font-bold text-primary-700">
                                  {option.price > 0 ? (
                                    <>
                                      {option.price} <CoinIcon size={14} className="inline h-3.5 w-3.5 align-middle" />
                                    </>
                                  ) : (
                                    "مشمول"
                                  )}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                        <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                          <p className="mb-3 text-md font-bold text-slate-500">غير مشمول</p>
                          <div className="flex flex-wrap gap-1.5">
                            {["الأضرار غير المذكورة في الوثيقة", "الاستخدام التجاري غير المصرح", "المخالفات المتعمدة"].map((label) => (
                              <span key={label} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-md text-red-600">
                                <CloseIcon className="h-3 w-3" />
                                {label}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
                          <div className="text-sm text-slate-600">
                            <span className="font-bold text-slate-900">{selectedOptionsFor(offer).length}</span> ميزة مختارة
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setDetailOffer(offer)}
                              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-primary-700 transition hover:bg-slate-100"
                            >
                              عرض كل التفاصيل
                            </button>
                            <button
                              type="button"
                              onClick={() => void buyOffer(offer)}
                              disabled={Boolean(loadingCompany)}
                              className={`rounded-xl px-8 py-2.5 text-lg font-bold transition ${
                                isBuying ? "cursor-not-allowed bg-primary-200 text-primary" : "bg-primary text-white hover:bg-primary-600"
                              }`}
                            >
                              {isBuying ? <span className="taam-spinner" /> : "اشترِ الآن"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
                {visiblePlusOffers.length === 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">لا توجد عروض مطابقة للتصفية المختارة.</div>
                )}
              </div>
            </div>

            <aside className="hidden xl:block">
              <div className="sticky top-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="mb-3 text-lg font-bold text-slate-900">ملخص اختيارك</h3>
                <p className="text-sm leading-relaxed text-slate-500">
                  اختر التغطيات الإضافية المناسبة لك من قائمة العروض ثم اضغط "اشترِ الآن" للمتابعة إلى الدفع.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  <li className="flex items-center justify-between">
                    <span>عدد الشركات المتاحة</span>
                    <span className="font-bold text-slate-900">{visiblePlusOffers.length}</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span>أقل سعر</span>
                    <span className="font-bold text-primary-700">{Math.round(cheapest).toLocaleString("en-US")} ر.س</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span>القيمة التقديرية للمركبة</span>
                    <span className="font-bold text-slate-900">{carValue.toLocaleString("en-US")} ر.س</span>
                  </li>
                </ul>
                <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs font-semibold leading-relaxed text-amber-700">
                  ⚠️ الوقت ينفد! اختر تأمينك الآن
                </div>
              </div>
            </aside>
          </div>
        </div>

        {detailOffer ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" onClick={() => setDetailOffer(null)}>
            <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl" onClick={(event) => event.stopPropagation()}>
              <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-100 bg-white p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={detailOffer.logo} alt={detailOffer.compname} className="h-full w-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-slate-900">{detailOffer.compname}</h3>
                    <p className="text-xs text-slate-500">ضد الغير بلس</p>
                  </div>
                </div>
                <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-100" onClick={() => setDetailOffer(null)} aria-label="إغلاق">
                  ✕
                </button>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-3xl font-extrabold text-primary-700">
                    {computeTotal(detailOffer).toLocaleString("en-US")} <span className="text-lg">ر.س</span>
                  </div>
                  <div className="mt-1 text-sm text-slate-400">السعر الإجمالي</div>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                      <div className="text-xs font-bold text-slate-500">تفاصيل التغطية</div>
                      <div className="mt-1 text-sm font-bold text-slate-700">ضد الغير بلس</div>
                    </div>
                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                      <div className="text-xs font-bold text-slate-500">نوع التغطية</div>
                      <div className="mt-1 text-sm font-bold text-slate-700">تغطية سيارة مالك الوثيقة</div>
                    </div>
                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                      <div className="text-xs font-bold text-slate-500">قيمة التحمل</div>
                      <div className="mt-1 text-sm font-bold text-slate-700">حسب الوثيقة</div>
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="mb-3 text-sm font-bold text-slate-500">المزايا والتغطيات</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {["تغطية ضد الغير مع مزايا إضافية", "خدمات مساعدة على الطريق", "خيارات إصلاح أو وكالة حسب العرض", "مزايا سيارة بديلة وتغطيات إضافية"].map((label) => (
                      <div key={label} className="flex items-start gap-2">
                        <span className="mt-0.5 shrink-0 text-emerald-500">✓</span>
                        <p className="text-sm text-slate-700">{label}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="mb-3 text-sm font-bold text-slate-500">المزايا الإضافية</p>
                  <div className="space-y-2">
                    {detailOffer.options.map((option, index) => {
                      const checked = isOptionChecked(detailOffer, index, option);
                      return (
                        <label key={`${detailOffer.compname}-detail-${index}`} className="flex cursor-pointer items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm text-slate-700">
                          <span className="flex items-start gap-2">
                            <input type="checkbox" checked={checked} onChange={() => toggleOption(detailOffer, index, option)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-700" />
                            <span>{option.label}</span>
                          </span>
                          <span className="shrink-0 whitespace-nowrap font-bold text-primary-700">
                            {option.price > 0 ? `${option.price} ر.س` : "مشمول"}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="mb-3 text-sm font-bold text-slate-500">غير مشمول</p>
                  <div className="flex flex-wrap gap-1.5">
                    {["الأضرار غير المذكورة في الوثيقة", "الاستخدام التجاري غير المصرح", "المخالفات المتعمدة"].map((label) => (
                      <span key={label} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-sm text-red-600">
                        <CloseIcon className="h-3 w-3" />
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="sticky bottom-0 flex items-center gap-3 border-t border-slate-200 bg-white p-4">
                <button
                  type="button"
                  disabled={Boolean(loadingCompany)}
                  onClick={() => {
                    const selected = detailOffer;
                    setDetailOffer(null);
                    void buyOffer(selected);
                  }}
                  className="flex h-11 flex-1 items-center justify-center rounded-xl bg-primary-700 px-5 text-sm font-bold text-white transition hover:bg-primary-800 disabled:bg-slate-400"
                >
                  {loadingCompany === detailOffer.compname ? "جاري المعالجة..." : "أكمل الشراء"}
                </button>
                <button type="button" className="h-11 rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 hover:bg-slate-50" onClick={() => setDetailOffer(null)}>
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    );
  }

  const isBas = serviceKey === "bas";
  const countdownUrgent = isBas && seconds <= 60;
  return (
    <div className="min-h-screen bg-[#eceef1]" dir="rtl">
      {isBas && (
        <div className={`mx-auto`}>
          <div className={`p-4 text-center shadow-md transition-all duration-300 ${countdownUrgent ? "animate-pulse-slow border-2 border-error-500 bg-error-50" : "bg-[#ffffe0]"}`}>
            <div className="flex items-center justify-center gap-3">
              <TimerIcon className={`h-6 w-6 ${countdownUrgent ? "text-error-600" : "text-slate-700"}`} />
              <h3 className={`text-sm font-semibold ${countdownUrgent ? "text-error-700" : "text-slate-700"}`}>سينقضي وقت التسعيرة خلال</h3>
              <div className={`text-sm font-bold ${countdownUrgent ? "text-error-600" : "text-primary-600"}`}>{timeRemaining(seconds)}</div>
            </div>
            {countdownUrgent && <p className="mt-2 text-sm font-semibold text-error-600">⚠️ الوقت ينفد! اختر تأمينك الآن</p>}
          </div>
        </div>
      )}

      <div className="container mx-auto mb-3 mt-4 px-4">
        <div className="mb-2 flex justify-center">
          <div className="flex w-full justify-center gap-2 p-2">
            {isBas ? (
              <>
                <button type="button" className="flex-1 rounded-full bg-primary px-4 py-2 text-center font-semibold text-white transition-colors">
                  ضد الغير
                </button>
                <button
                  type="button"
                  onClick={() => navigate("service_prem")}
                  className="flex-1 rounded-full border-2 border-slate-300 px-4 py-2 text-center font-semibold text-slate-700 transition-colors hover:bg-primary hover:text-white"
                >
                  شامل
                </button>
              </>
            ) : (
              <>
                <button type="button" className="flex-1 rounded-full bg-primary px-4 py-2 text-center font-semibold text-white transition-colors">
                  شامل
                </button>
                <button
                  type="button"
                  onClick={() => navigate("service_bas")}
                  className="flex-1 rounded-full border-2 border-slate-300 px-4 py-2 text-center font-semibold text-slate-700 transition-colors hover:bg-primary hover:text-white"
                >
                  ضد الغير
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="container mx-auto mb-6 mt-4 px-4">
        <div className={`rounded-lg p-4 text-center ${isBas ? "text-slate-700" : "text-primary"}`}>
          <h2 className="mb-2 text-lg font-bold">{meta.title}</h2>
          <p className="text-sm opacity-90">{meta.subtitle}</p>
        </div>
      </div>

      <div className="container mx-auto px-4 pb-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {offers.map((offer) => {
            const total = computeTotal(offer);
            const isBuying = loadingCompany === offer.compname;
            return (
              <div key={offer.compname} className="h-full rounded-xl border-l-4 border-l-primary-700 bg-white p-6 shadow-lg">
                <div className="mb-4 flex items-start justify-between">
                  <div>
                    <h3 className="mb-1 font-bold text-slate-700">{offer.compname}</h3>
                    <p className={`text-sm font-semibold ${isBas ? "text-primary" : "text-primary"}`}>{meta.offerLabel}</p>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={offer.logo} alt={`شعار ${offer.compname}`} className="h-11 object-contain" />
                </div>
                <hr className="my-4 border-primary-200" />
                <h4 className={`mb-4 font-bold ${isBas ? "text-slate-700" : "text-primary"}`}>{meta.benefitsTitle}</h4>
                {isBas ? (
                  <>
                    <div className="mb-3 flex items-start justify-between">
                      <div className="flex items-start">
                        <input type="checkbox" checked disabled className="ml-2 mt-1 h-4 w-4 rounded border-primary" style={{ accentColor: "#0088eb" }} />
                        <div className="mr-2 flex-1">
                          <label className="text-sm text-slate-700">
                            المسؤولية المدنية تجاه الغير
                            <br />
                            <strong>
                              بحد أقصى 10,000,000 <CoinIcon size={14} className="inline h-3.5 w-3.5 align-middle" />
                            </strong>
                          </label>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-primary">مشمول</span>
                    </div>
                    <h4 className="mb-4 font-bold text-slate-700">المزايا الإضافية</h4>
                    {offer.options.map((option, index) => {
                      const isChecked = isOptionChecked(offer, index, option);
                      return (
                        <div key={`${offer.compname}-${index}`} className="mb-3 flex items-start justify-between">
                          <div className="flex items-start">
                            <input
                              type="checkbox"
                              id={`${offer.compname}_${index}`}
                              checked={isChecked}
                              onChange={() => toggleOption(offer, index, option)}
                              className="ml-2 mt-1 h-4 w-4 rounded border-primary"
                              style={{ accentColor: "#23f0a0" }}
                            />
                            <div className="mr-2 flex-1">
                              <label htmlFor={`${offer.compname}_${index}`} className="cursor-pointer text-sm text-slate-700">
                                {option.label}
                              </label>
                            </div>
                          </div>
                          <span className="text-sm font-semibold text-primary">
                            {option.price > 0 ? (
                              <>
                                {option.price} <CoinIcon size={14} className="inline h-3.5 w-3.5 align-middle" />
                              </>
                            ) : (
                              "مشمول"
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </>
                ) : (
                  <>
                    <div className="mb-3 flex items-start justify-between">
                      <div className="flex items-start">
                        <input type="checkbox" checked disabled className="ml-2 mt-1 h-4 w-4 rounded border-gray-300" style={{ accentColor: "#0088eb" }} />
                        <div className="mr-2 flex-1">
                          <label className="text-sm text-primary">
                            تغطية شاملة للمركبة
                            <br />
                            <strong>تأمين شامل ضد جميع الأخطار</strong>
                          </label>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-orange-600">مشمول</span>
                    </div>
                    {offer.options.map((option, index) => {
                      const isChecked = isOptionChecked(offer, index, option);
                      return (
                        <div key={`${offer.compname}-${index}`} className="mb-3 flex items-start justify-between">
                          <div className="flex items-start">
                            <input
                              type="checkbox"
                              id={`${offer.compname}_${index}`}
                              checked={isChecked}
                              onChange={() => toggleOption(offer, index, option)}
                              className="ml-2 mt-1 h-4 w-4 rounded border-gray-300"
                              style={{ accentColor: "#0088eb" }}
                            />
                            <div className="mr-2 flex-1">
                              <label htmlFor={`${offer.compname}_${index}`} className="cursor-pointer text-sm text-primary">
                                {option.label}
                              </label>
                            </div>
                          </div>
                          <span className="text-sm font-semibold text-orange-600">
                            {option.price > 0 ? (
                              <>
                                {option.price} <CoinIcon size={14} className="inline h-3.5 w-3.5 align-middle" />
                              </>
                            ) : (
                              "مشمول"
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </>
                )}
                <div className="mt-6 flex items-center justify-between border-t border-primary-200 pt-4">
                  <div className="text-2xl font-bold text-primary">
                    {total.toFixed(0)} <CoinIcon size={18} className="inline-block h-4 w-4 align-middle" />
                  </div>
                  <button
                    type="button"
                    onClick={() => void buyOffer(offer)}
                    disabled={Boolean(loadingCompany)}
                    className={`rounded-lg px-6 py-2 text-2xl font-bold transition-colors ${
                      isBuying ? "cursor-not-allowed bg-primary-200 text-primary" : "bg-primary text-white hover:bg-primary"
                    }`}
                  >
                    {isBuying ? <span className="taam-spinner" /> : "اشترِ الآن"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

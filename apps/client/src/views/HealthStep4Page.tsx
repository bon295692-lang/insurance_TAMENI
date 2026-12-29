"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { StepProgress } from "@/components/ui/StepProgress";
import { saveHealthQuote } from "@/lib/app-data";
import { HEALTH_QUOTES } from "@/lib/mock-data";
import { STORAGE_KEYS, readJSON } from "@/lib/storage";
import type { HealthDeclaration, HealthMember, HealthQuote } from "@/lib/types";

export function HealthStep4Page() {
  const { navigate, sendPageNavigation, socket, userInfo, hydrated, ensureApplication, updateApplication } = useApp();
  const [members, setMembers] = useState<HealthMember[]>([]);
  const [declarations, setDeclarations] = useState<Record<string, HealthDeclaration>>({});
  const [selectedId, setSelectedId] = useState("");
  const [buyingId, setBuyingId] = useState<string | null>(null);

  useEffect(() => {
    sendPageNavigation("قائمة عروض الأسعار");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!hydrated) return;
    const storedMembers = readJSON<HealthMember[]>(STORAGE_KEYS.healthMembers, []);
    setMembers(Array.isArray(storedMembers) ? storedMembers : []);
    const storedDeclarations = readJSON<Record<string, HealthDeclaration>>(STORAGE_KEYS.healthDeclarations, {});
    setDeclarations(storedDeclarations && typeof storedDeclarations === "object" ? storedDeclarations : {});
    const storedQuote = readJSON<HealthQuote | null>(STORAGE_KEYS.healthSelectedQuote, null);
    if (storedQuote?.id) setSelectedId(storedQuote.id);
  }, [hydrated]);

  const stats = useMemo(() => {
    let declaration = 0;
    for (const member of members) {
      const item = declarations[member.idNumber];
      if (item && (item.q1 || item.q2 || item.q3)) declaration += 1;
    }
    return { total: members.length, declaration, noDeclaration: Math.max(0, members.length - declaration) };
  }, [members, declarations]);

  const chooseQuote = (quote: HealthQuote) => {
    const total = Number((quote.totalWithoutVat * (1 + quote.vatRate)).toFixed(2));
    const selectedQuote: HealthQuote = { ...quote, totalPrice: total };
    setSelectedId(quote.id);
    setBuyingId(quote.id);
    saveHealthQuote(selectedQuote);
    ensureApplication("health");
    updateApplication({
      product: "health",
      status: "quote_selected",
      stage: "quotes",
      companyName: quote.companyName,
      companyLogo: quote.companyLogo,
      amount: total,
      data: { quoteId: quote.id, membersCount: members.length },
    });
    if (socket?.connected) {
      const key = `health_quotes:${userInfo?.uuid || "guest"}`;
      socket.emit("health4:submitted", {
        step: "healthcare step4",
        submissionKey: key,
        selectedQuote,
        quotesCount: HEALTH_QUOTES.length,
        memberCount: members.length,
        userId: userInfo?.uuid ?? "guest",
        uuid: userInfo?.uuid ?? "guest",
        timestamp: new Date().toISOString(),
      });
    }
    window.setTimeout(() => navigate("invoice"), 150);
  };

  return (
    <div className="min-h-screen bg-white" dir="rtl">
      <div className="mx-auto max-w-5xl px-3 py-4">
        <div className="health-step3-zoom m-4 rounded-2xl bg-white p-6 shadow-lg">
          <StepProgress
            steps={[
              { label: "تفاصيل الشركة", state: "done" },
              { label: "معلومات المؤمن لهم", state: "done" },
              { label: "الإفصاحات الطبية", state: "done" },
              { label: "قائمة الأسعار", state: "active" },
              { label: "الدفع", state: "todo" },
            ]}
          />

          <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">قائمة عروض الأسعار</h1>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                عروض الأسعار التالية تختلف حسب فئات التأمين للمؤمن لهم وحسب الخدمات والمنافع التى يقدمها التأمين، كما تختلف شبكة التغطية حسب شركة التأمين، يمكنك تصفح معلومات المنتج بجانب كل عرض.
              </p>
              <p className="mt-1 text-sm font-bold text-primary">اختر أفضل عرض يناسبك</p>

              <div className="mt-4 space-y-3">
                {HEALTH_QUOTES.map((quote) => {
                  const vat = quote.totalWithoutVat * quote.vatRate;
                  const total = quote.totalWithoutVat + vat;
                  const isSelected = selectedId === quote.id;
                  return (
                    <div
                      key={quote.id}
                      className={`rounded-2xl border bg-white p-4 transition ${
                        isSelected ? "border-primary shadow-md ring-2 ring-primary/20" : "border-slate-200 shadow-sm hover:border-primary-200"
                      }`}
                    >
                      <div className="quote-card-inner">
                        <div className="quote-left flex items-center gap-3">
                          <div className="quote-logo flex h-14 w-28 shrink-0 items-center justify-center rounded-xl border border-slate-100 bg-white p-1">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={quote.companyLogo} alt={quote.companyName} className="h-full w-full object-contain" />
                          </div>
                          <div className="quote-company">
                            <div className="text-sm font-bold text-gray-900">{quote.companyName}</div>
                          </div>
                        </div>

                        <div className="quote-mid mt-4">
                          <div className="mb-2 text-base font-extrabold text-gray-900">{quote.productTitle}</div>
                          <div className="mb-2 text-sm font-bold text-gray-700">معلومات المنتج</div>
                          <div className="space-y-1 text-sm text-gray-700">
                            {(quote.bullets ?? []).slice(0, 3).map((bullet, index) => (
                              <div key={index}>- {bullet}</div>
                            ))}
                          </div>
                          <div className="mt-2 text-sm text-gray-500">
                            *الشبكة تخضع للتغيير استناداً لتاريخ تجديد وانتهاء اعتماد مجلس الضمان الصحي التعاوني ومزودي الخدمة
                          </div>
                        </div>

                        <div className="mt-4 grid gap-4 md:grid-cols-[1fr_240px] md:items-end">
                          <div className="rounded-xl border border-gray-200 bg-white p-3">
                            <div className="flex justify-between text-sm text-gray-700">
                              <span>المجموع (بدون ضريبة):</span>
                              <span dir="ltr">{quote.totalWithoutVat.toFixed(2)} ر.س</span>
                            </div>
                            <div className="mt-1 flex justify-between text-sm text-gray-700">
                              <span>+ضريبة القيمة المضافة ({(quote.vatRate * 100).toFixed(2)}%):</span>
                              <span dir="ltr">{vat.toFixed(2)} ر.س</span>
                            </div>
                            <div className="mt-2 flex items-center justify-between border-t pt-2">
                              <span className="text-gray-900">المجموع</span>
                              <span className="text-lg font-extrabold text-green-700">
                                {total.toFixed(2)} <span className="text-sm font-bold text-gray-800">ر.س</span>
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-col">
                            <button
                              type="button"
                              onClick={() => chooseQuote(quote)}
                              disabled={buyingId === quote.id}
                              className="h-11 rounded-xl bg-primary text-sm font-bold text-white transition hover:bg-primary-600 disabled:opacity-70"
                            >
                              {buyingId === quote.id ? "جاري التجهيز..." : "اشترِ الآن"}
                            </button>
                            {quote.isLimited ? <div className="mt-2 text-center text-[11px] font-bold text-yellow-700">عرض محدود</div> : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <aside className="space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <h3 className="mb-3 font-bold text-slate-900">المؤمن لهم</h3>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">لا يوجد افصاح طبي:</span>
                    <span className="font-extrabold text-amber-700">{stats.noDeclaration}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">افصاح طبي:</span>
                    <span className="font-extrabold text-primary">{stats.declaration}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                    <span className="text-slate-600">المجموع الكلي:</span>
                    <span className="font-extrabold text-green-700">{stats.total}</span>
                  </div>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-6 text-slate-500">
                <h3 className="mb-2 text-sm font-bold text-slate-800">معلومات المنتج</h3>
                <p>*الشبكة تخضع للتغيير استناداً لتاريخ تجديد وانتهاء اعتماد مجلس الضمان الصحي التعاوني ومزودي الخدمة</p>
              </div>
              <button
                type="button"
                onClick={() => navigate("healthcare_step3")}
                className="h-11 w-full rounded-xl bg-gray-100 text-sm font-bold text-gray-800 hover:bg-gray-200"
              >
                السابق
              </button>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}

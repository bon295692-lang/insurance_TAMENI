"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { ChatIcon, ChevronDownIcon, PhoneIcon, ShieldIcon } from "@/components/ui/Icons";
import { HOME_FAQ } from "@/lib/mock-data";

export function SupportPage() {
  const { navigate, sendPageNavigation, setChatOpen } = useApp();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  useEffect(() => {
    sendPageNavigation("الدعم والمساعدة");
  }, [sendPageNavigation]);

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <section className="bg-primary-800 py-12 text-white">
        <div className="container mx-auto px-4 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/10">
            <ShieldIcon className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold lg:text-4xl">الدعم والمساعدة</h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-8 text-primary-100">
            نحن هنا لمساعدتك في كل خطوة. تصفح الأسئلة الشائعة أو تواصل مع فريق خدمة العملاء عبر القنوات المتاحة.
          </p>
        </div>
      </section>

      <main className="container mx-auto max-w-5xl px-4 py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <a href="tel:8002444455" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-primary-200 hover:shadow-md">
            <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary-light text-primary">
              <PhoneIcon className="h-6 w-6" />
            </div>
            <h2 className="text-base font-bold text-slate-900">الرقم الموحد</h2>
            <p className="mt-1 text-2xl font-extrabold text-primary" dir="ltr">
              800 244 4455
            </p>
            <p className="mt-2 text-xs text-slate-500">اتصال مجاني داخل المملكة — على مدار الساعة</p>
          </a>

          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="rounded-2xl border border-slate-200 bg-white p-6 text-right shadow-sm transition hover:border-primary-200 hover:shadow-md"
          >
            <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ChatIcon className="h-6 w-6" />
            </div>
            <h2 className="text-base font-bold text-slate-900">المحادثة الفورية</h2>
            <p className="mt-1 text-sm font-bold text-emerald-700">ابدأ محادثة مع خدمة العملاء</p>
            <p className="mt-2 text-xs text-slate-500">رد فوري خلال دقائق — أيام العمل 24/7</p>
          </button>

          <button
            type="button"
            onClick={() => navigate("status")}
            className="rounded-2xl border border-slate-200 bg-white p-6 text-right shadow-sm transition hover:border-primary-200 hover:shadow-md"
          >
            <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <ShieldIcon className="h-6 w-6" />
            </div>
            <h2 className="text-base font-bold text-slate-900">متابعة الطلب</h2>
            <p className="mt-1 text-sm font-bold text-amber-700">استعلام عن حالة طلبك أو وثيقتك</p>
            <p className="mt-2 text-xs text-slate-500">برقم المرجع أو رقم الوثيقة</p>
          </button>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_320px]">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-xl font-bold text-slate-900">الأسئلة الشائعة</h2>
            <div className="divide-y divide-slate-100">
              {HOME_FAQ.map((item, index) => {
                const open = openIndex === index;
                return (
                  <div key={item.q} className="py-3">
                    <button
                      type="button"
                      onClick={() => setOpenIndex(open ? null : index)}
                      className="flex w-full items-center justify-between gap-3 text-right text-sm font-bold text-slate-800"
                      aria-expanded={open}
                    >
                      <span>{item.q}</span>
                      <ChevronDownIcon className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
                    </button>
                    {open ? <p className="mt-2 text-sm leading-7 text-slate-600">{item.a}</p> : null}
                  </div>
                );
              })}
            </div>
          </section>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="mb-3 text-base font-bold text-slate-900">روابط سريعة</h3>
              <div className="flex flex-col gap-2">
                <button type="button" onClick={() => navigate("account")} className="rounded-xl border border-slate-200 px-4 py-2.5 text-right text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                  لوحة متابعة العميل
                </button>
                <button type="button" onClick={() => navigate("invoice")} className="rounded-xl border border-slate-200 px-4 py-2.5 text-right text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                  صفحة الدفع
                </button>
                <button type="button" onClick={() => navigate("privacy")} className="rounded-xl border border-slate-200 px-4 py-2.5 text-right text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                  سياسة الخصوصية
                </button>
                <button type="button" onClick={() => navigate("home")} className="rounded-xl bg-primary px-4 py-2.5 text-center text-sm font-bold text-white transition hover:bg-primary-600">
                  العودة للرئيسية
                </button>
              </div>
            </div>
            <div className="rounded-2xl border border-primary-200 bg-primary-light p-6">
              <h3 className="text-base font-bold text-slate-900">ساعات العمل</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">فريق خدمة العملاء متاح على مدار الساعة طوال أيام الأسبوع لخدمتكم.</p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

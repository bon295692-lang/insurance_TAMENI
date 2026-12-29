"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { CheckCircleIcon, ChevronDownIcon } from "@/components/ui/Icons";
import { HEALTH_QUOTES, HOME_FAQ, HOME_INSURANCE_TYPES, HOME_PRODUCT_CARDS } from "@/lib/mock-data";
import { formatSar } from "@/lib/format";

export function MotorProductPage() {
  const { navigate, sendPageNavigation } = useApp();

  useEffect(() => {
    sendPageNavigation("تأمين السيارات");
  }, [sendPageNavigation]);

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <section className="mobile-hero relative overflow-hidden py-14 text-white">
        <div className="absolute inset-0 bg-primary-800/70" />
        <div className="container relative z-10 mx-auto px-4 text-center">
          <span className="inline-block rounded-full bg-primary-500 px-4 py-1 text-xs font-bold text-primary-50">تأمين المركبات</span>
          <h1 className="mt-4 text-3xl font-extrabold lg:text-5xl">قارن وأصدر تأمين سيارتك في دقائق</h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-8 text-primary-50 lg:text-base">
            عروض فورية من أكثر من 15 شركة تأمين مرخصة، مع إمكانية اختيار التغطية المناسبة وإصدار الوثيقة إلكترونياً.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => navigate("details")} className="rounded-xl bg-white px-6 py-3 font-bold text-primary transition hover:bg-primary-50">
              احصل على عرض سعر
            </button>
            <button type="button" onClick={() => navigate("home")} className="rounded-xl border border-white/60 px-6 py-3 font-bold text-white transition hover:bg-white/10">
              الرئيسية
            </button>
          </div>
        </div>
      </section>

      <main className="container mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-5 lg:grid-cols-3">
          {HOME_PRODUCT_CARDS.map((card) => (
            <div key={card.title} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-lg">
              <span className="mb-3 inline-block w-fit rounded-full bg-primary-light px-3 py-1 text-xs font-bold text-primary">{card.badge}</span>
              <h2 className="text-xl font-extrabold text-slate-900">{card.title}</h2>
              <p className="mt-2 text-sm leading-7 text-slate-500">{card.subtitle}</p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-700">
                {card.features.slice(0, 5).map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => navigate("details")} className="mt-5 rounded-xl bg-primary py-3 font-bold text-white transition hover:bg-primary-600">
                {card.cta}
              </button>
            </div>
          ))}
        </div>

        <section className="mt-12 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-center text-xl font-bold text-slate-900">كيف تصدر تأمينك؟</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { step: "1", title: "أدخل بياناتك", desc: "اختر نوع التأمين وأدخل بيانات المركبة ومالكها." },
              { step: "2", title: "قارن العروض", desc: "استعرض عروض شركات التأمين وقارن الأسعار والتغطيات." },
              { step: "3", title: "ادفع واستلم", desc: "أكمل الدفع الإلكتروني واستلم وثيقتك فوراً." },
            ].map((item) => (
              <div key={item.step} className="rounded-xl bg-slate-50 p-5 text-center">
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary font-bold text-white">{item.step}</div>
                <h3 className="font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1 text-sm leading-7 text-slate-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          {HOME_INSURANCE_TYPES.map((type) => (
            <div key={type.key} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={type.icon} alt={type.title} className="h-12 w-12 object-contain" />
              <div>
                <p className="font-bold text-slate-900">{type.title}</p>
                <p className="text-xs leading-6 text-slate-500">{type.description}</p>
              </div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

const HEALTH_FAQ = [
  { q: "من يمكنه الاستفادة من التأمين الطبي للمنشآت الصغيرة والمتوسطة؟", a: "المنشآت الصغيرة والمتوسطة المسجلة نظاماً والتي تضم عدداً محدوداً من الموظفين، مع إمكانية إضافة التابعين وفق الشروط." },
  { q: "ما هي فئات التأمين الطبي؟", a: "تشمل الفئات Basic وC وB وA وVIP، وتختلف الفئة حسب شريحة الراتب والتغطيات المطلوبة." },
  { q: "هل يمكنني إضافة المؤمن لهم بعد صدور الوثيقة؟", a: "نعم، يمكن إضافة مؤمن لهم جدد خلال فترة العقد وفق شروط شركة التأمين وسداد القسط الإضافي إن وجد." },
  { q: "كم تستغرق عملية إصدار الوثيقة؟", a: "بعد اعتماد العرض وسداد الدفعة الإلكترونية يتم إصدار الوثيقة مباشرة وإرسال نسخة منها إلى بريدك الإلكتروني." },
];

export function HealthProductPage() {
  const { navigate, sendPageNavigation } = useApp();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    sendPageNavigation("التأمين الصحي");
  }, [sendPageNavigation]);

  const minPrice = Math.min(...HEALTH_QUOTES.map((quote) => quote.totalWithoutVat * (1 + quote.vatRate)));

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <section className="mobile-hero2 relative overflow-hidden py-14 text-white">
        <div className="absolute inset-0 bg-primary-800/70" />
        <div className="container relative z-10 mx-auto px-4 text-center">
          <span className="inline-block rounded-full bg-primary-500 px-4 py-1 text-xs font-bold text-primary-50">التأمين الطبي</span>
          <h1 className="mt-4 text-3xl font-extrabold lg:text-5xl">تأمين طبي شامل لمنشأتك وفريقك</h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-8 text-primary-50 lg:text-base">
            احصل على عروض تنافسية من شركات التأمين الطبي المرخصة، مع تغطيات متنوعة وإصدار إلكتروني سريع.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => navigate("healthcare_step1")} className="rounded-xl bg-white px-6 py-3 font-bold text-primary transition hover:bg-primary-50">
              احصل على عرض سعر
            </button>
            <button type="button" onClick={() => navigate("home")} className="rounded-xl border border-white/60 px-6 py-3 font-bold text-white transition hover:bg-white/10">
              الرئيسية
            </button>
          </div>
          <p className="mt-4 text-xs text-primary-50">
            عروض تبدأ من <strong className="text-sm">{formatSar(minPrice)}</strong> شاملة ضريبة القيمة المضافة
          </p>
        </div>
      </section>

      <main className="container mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { title: "تغطيات طبية شاملة", desc: "عيادات خارجية، تنويم، عمليات جراحية، أدوية، وخدمات تشخيصية وفق شبكة معتمدة." },
            { title: "مقارنة سهلة للعروض", desc: "استعرض عروض شركات التأمين الطبي وقارن الأسعار والمنافع والشبكات الطبية." },
            { title: "إدارة كاملة للمؤمن لهم", desc: "أضف الموظفين والتابعين، أكمل الإفصاحات الطبية، واحصل على الوثيقة إلكترونياً." },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary-light text-primary">
                <CheckCircleIcon className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">{item.title}</h2>
              <p className="mt-2 text-sm leading-7 text-slate-500">{item.desc}</p>
            </div>
          ))}
        </div>

        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-center text-xl font-bold text-slate-900">شركات التأمين الطبي المتاحة</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HEALTH_QUOTES.map((quote) => (
              <div key={quote.id} className="rounded-xl border border-slate-200 p-4 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={quote.companyLogo} alt={quote.companyName} className="mx-auto mb-3 h-14 w-full object-contain" />
                <p className="text-sm font-bold text-slate-800">{quote.companyName}</p>
                <p className="mt-1 text-xs leading-6 text-slate-500">{quote.productTitle}</p>
                <p className="mt-2 text-sm font-extrabold text-primary">{formatSar(quote.totalWithoutVat * (1 + quote.vatRate))}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-xl font-bold text-slate-900">خطوات الحصول على التأمين الطبي</h2>
            <ol className="space-y-4">
              {[
                "أدخل بيانات المنشأة والمالك المسؤول.",
                "أضف بيانات المؤمن لهم (الموظفين والتابعين).",
                "أكمل الإفصاحات الطبية لكل مؤمن له.",
                "قارن عروض شركات التأمين واختر الأنسب.",
                "أكمل الدفع الإلكتروني واستلم الوثيقة.",
              ].map((step, index) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{index + 1}</span>
                  <span className="pt-1 text-sm leading-7 text-slate-700">{step}</span>
                </li>
              ))}
            </ol>
            <button type="button" onClick={() => navigate("healthcare_step1")} className="mt-6 w-full rounded-xl bg-primary py-3 font-bold text-white transition hover:bg-primary-600">
              ابدأ الآن
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-xl font-bold text-slate-900">الأسئلة الشائعة</h2>
            <div className="divide-y divide-slate-100">
              {HEALTH_FAQ.map((item, index) => {
                const open = openFaq === index;
                return (
                  <div key={item.q} className="py-3">
                    <button type="button" onClick={() => setOpenFaq(open ? null : index)} className="flex w-full items-center justify-between gap-3 text-right text-sm font-bold text-slate-800" aria-expanded={open}>
                      <span>{item.q}</span>
                      <ChevronDownIcon className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
                    </button>
                    {open ? <p className="mt-2 text-sm leading-7 text-slate-600">{item.a}</p> : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <div className="mt-8 text-center">
          <p className="text-sm text-slate-500">هل لديك استفسار عن تأمين المركبات؟</p>
          <button type="button" onClick={() => navigate("motor_product")} className="mt-2 rounded-xl border border-primary px-5 py-2.5 text-sm font-bold text-primary transition hover:bg-primary-light">
            تعرف على تأمين المركبات
          </button>
        </div>
        <p className="sr-only">{HOME_FAQ.length}</p>
      </main>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { CheckCircleIcon, ClockIcon, ShieldIcon } from "@/components/ui/Icons";
import { getHealthMembers, getMotorAppData, getSelectedInsurance } from "@/lib/app-data";
import { formatArabicDate, formatSar } from "@/lib/format";
import type { StoredApplication } from "@/lib/types";

const STATUS_LABELS: Record<StoredApplication["status"], string> = {
  draft: "مسودة",
  offer_selected: "تم اختيار العرض",
  quote_selected: "تم اختيار العرض",
  payment_pending: "بانتظار الدفع",
  payment_verified: "تم التحقق من الدفع",
  policy_issued: "تم إصدار الوثيقة",
  cancelled: "ملغي",
};

const STATUS_TONE: Record<StoredApplication["status"], string> = {
  draft: "bg-slate-100 text-slate-700",
  offer_selected: "bg-sky-100 text-sky-700",
  quote_selected: "bg-sky-100 text-sky-700",
  payment_pending: "bg-amber-100 text-amber-700",
  payment_verified: "bg-emerald-100 text-emerald-700",
  policy_issued: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

function productLabel(product: StoredApplication["product"]): string {
  if (product === "health") return "التأمين الطبي";
  if (product === "booking") return "خدمة الفحص الفني الدوري";
  return "تأمين المركبات";
}

export function AccountPage() {
  const { navigate, sendPageNavigation, hydrated, application } = useApp();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    sendPageNavigation("لوحة متابعة العميل");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (hydrated) setReady(true);
  }, [hydrated]);

  const extras = useMemo(() => {
    if (!ready) return null;
    const motor = getMotorAppData();
    const selected = getSelectedInsurance();
    const members = getHealthMembers();
    return { motor, selected, members };
  }, [ready]);

  if (!ready) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="taam-spinner" />
      </div>
    );
  }

  const app = application;
  const timeline = app
    ? [
        { label: "إنشاء الطلب", done: true, active: app.status === "draft" },
        { label: "اختيار العرض", done: ["quote_selected", "payment_pending", "payment_verified", "policy_issued"].includes(app.status), active: app.status === "quote_selected" },
        { label: "الدفع", done: ["payment_verified", "policy_issued"].includes(app.status), active: app.status === "payment_pending" },
        { label: "إصدار الوثيقة", done: app.status === "policy_issued", active: app.status === "policy_issued" },
      ]
    : [];

  const primaryAction = (): { label: string; run: () => void } => {
    if (!app) return { label: "ابدأ تأمينك الآن", run: () => navigate("home") };
    if (app.product === "health") {
      if (app.status === "draft") return { label: "إكمال بيانات التأمين الطبي", run: () => navigate("healthcare_step1") };
      if (app.status === "quote_selected" || app.status === "payment_pending") return { label: "إكمال الدفع", run: () => navigate("invoice") };
      if (app.status === "payment_verified" || app.status === "policy_issued") return { label: "عرض الوثيقة", run: () => navigate("payment_success") };
    }
    if (app.status === "draft" || app.status === "offer_selected") {
      const completed = getMotorAppData();
      return completed ? { label: "اختيار العرض", run: () => navigate("details") } : { label: "إكمال بيانات التأمين", run: () => navigate("quote/motor") };
    }
    if (app.status === "quote_selected" || app.status === "payment_pending") return { label: "إكمال الدفع", run: () => navigate("invoice") };
    if (app.status === "payment_verified" || app.status === "policy_issued") return { label: "عرض الوثيقة", run: () => navigate("payment_success") };
    return { label: "بدء طلب جديد", run: () => navigate("home") };
  };

  const action = primaryAction();

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <section className="bg-primary-800 py-10 text-white">
        <div className="container mx-auto px-4">
          <p className="mb-2 text-sm text-primary-100">منصة تأميني</p>
          <h1 className="text-2xl font-bold lg:text-4xl">لوحة متابعة العميل</h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-primary-100">
            تابع حالة طلب التأمين، استكمل الدفع، واطّلع على وثيقتك الإلكترونية من مكان واحد.
          </p>
        </div>
      </section>

      <main className="container mx-auto max-w-5xl px-4 py-8">
        {!app ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary-light text-primary">
              <ShieldIcon className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">لا يوجد طلب حالياً</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-slate-500">
              ابدأ رحلة الحصول على وثيقة التأمين الخاصة بك سواء كان تأمين المركبات أو التأمين الطبي، وستظهر تفاصيل طلبك هنا مباشرة.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => navigate("home")} className="rounded-xl bg-primary px-6 py-3 font-bold text-white transition hover:bg-primary-600">
                البدء من الرئيسية
              </button>
              <button type="button" onClick={() => navigate("details")} className="rounded-xl border border-primary px-6 py-3 font-bold text-primary transition hover:bg-primary-light">
                تأمين المركبات
              </button>
              <button type="button" onClick={() => navigate("healthcare_step1")} className="rounded-xl border border-primary px-6 py-3 font-bold text-primary transition hover:bg-primary-light">
                التأمين الطبي
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-slate-400">رقم المرجع</p>
                    <p className="font-mono text-lg font-bold text-slate-900" dir="ltr">
                      {app.reference}
                    </p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_TONE[app.status]}`}>{STATUS_LABELS[app.status]}</span>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">نوع المنتج</p>
                    <p className="mt-1 font-bold text-slate-900">{productLabel(app.product)}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">شركة التأمين</p>
                    <p className="mt-1 font-bold text-slate-900">{app.companyName || "لم يتم الاختيار بعد"}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">المبلغ</p>
                    <p className="mt-1 font-bold text-slate-900">
                      {typeof app.amount === "number"
                        ? formatSar(app.amount)
                        : typeof app.totalPrice === "number"
                          ? formatSar(app.totalPrice)
                          : typeof app.data?.amount === "number"
                            ? formatSar(Number(app.data.amount))
                            : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">رقم الوثيقة</p>
                    <p className="mt-1 font-bold text-slate-900" dir="ltr">
                      {app.policyNumber || "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">تاريخ الطلب</p>
                    <p className="mt-1 font-bold text-slate-900">{formatArabicDate(app.createdAt.slice(0, 10))}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">آخر تحديث</p>
                    <p className="mt-1 font-bold text-slate-900">{formatArabicDate(app.updatedAt.slice(0, 10))}</p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button type="button" onClick={action.run} className="rounded-xl bg-primary px-5 py-3 font-bold text-white transition hover:bg-primary-600">
                    {action.label}
                  </button>
                  <button type="button" onClick={() => navigate("invoice")} className="rounded-xl border border-slate-300 px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-50">
                    عرض الفاتورة
                  </button>
                  <button type="button" onClick={() => navigate("status")} className="rounded-xl border border-slate-300 px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-50">
                    تتبع الطلب
                  </button>
                </div>
              </div>

              {extras?.motor ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="mb-3 text-base font-bold text-slate-900">بيانات المركبة</h3>
                  <div className="grid gap-3 text-sm sm:grid-cols-2">
                    <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">نوع الوثيقة</span>
                      <span className="font-bold text-slate-800">{String(extras.motor.TypeOfInsuranceContract || "—")}</span>
                    </div>
                    <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">اسم المالك</span>
                      <span className="font-bold text-slate-800">{String(extras.motor.documentOwnerName || "—")}</span>
                    </div>
                    <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">الماركة / الموديل</span>
                      <span className="font-bold text-slate-800">
                        {[extras.motor.vicinfomainVehicle?.make || extras.motor.CarMakeModel, extras.motor.CarModel].filter(Boolean).join(" ") || "—"}
                      </span>
                    </div>
                    <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">سنة الصنع</span>
                      <span className="font-bold text-slate-800">{String(extras.motor.ManufactureYear || extras.motor.modelYear || "—")}</span>
                    </div>
                    <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">رقم اللوحة</span>
                      <span className="font-bold text-slate-800">{extras.motor.vicinfomainVehicle?.plateNumber || "—"}</span>
                    </div>
                    <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">تاريخ بداية التأمين</span>
                      <span className="font-bold text-slate-800">{extras.motor.InsuranceStartDate ? formatArabicDate(String(extras.motor.InsuranceStartDate)) : "—"}</span>
                    </div>
                  </div>
                  {extras.selected ? (
                    <p className="mt-4 rounded-xl bg-primary-light px-4 py-3 text-sm font-semibold text-primary">
                      العرض المختار: {extras.selected.company?.compname || extras.selected.company?.name} — {formatSar(Number(extras.selected.totalPrice || 0))}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {app.product === "health" ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="mb-3 text-base font-bold text-slate-900">تفاصيل التأمين الطبي</h3>
                  <div className="grid gap-3 text-sm sm:grid-cols-2">
                    <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">عدد المؤمن لهم</span>
                      <span className="font-bold text-slate-800">{extras?.members.length || 0}</span>
                    </div>
                    <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">شركة التأمين</span>
                      <span className="font-bold text-slate-800">{app.companyName || "—"}</span>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <aside className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="mb-4 text-base font-bold text-slate-900">مسار الطلب</h3>
                <div className="space-y-4">
                  {timeline.map((item, index) => (
                    <div key={item.label} className="flex items-start gap-3">
                      <div className="flex flex-col items-center">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                            item.done ? "bg-primary text-white" : item.active ? "bg-primary-light text-primary" : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          {item.done && app.status !== "draft" && index < timeline.length - 1 ? <CheckCircleIcon className="h-4 w-4" /> : index + 1}
                        </span>
                        {index < timeline.length - 1 ? <span className={`mt-1 h-6 w-0.5 ${item.done ? "bg-primary-200" : "bg-slate-200"}`} /> : null}
                      </div>
                      <div>
                        <p className={`text-sm font-bold ${item.done || item.active ? "text-slate-900" : "text-slate-400"}`}>{item.label}</p>
                        <p className="text-xs text-slate-500">
                          {item.done ? "مكتمل" : item.active ? "قيد التنفيذ" : "بانتظار"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="mb-2 flex items-center gap-2 text-base font-bold text-slate-900">
                  <ClockIcon className="h-5 w-5 text-primary" />
                  الدعم والمساعدة
                </h3>
                <p className="text-sm leading-7 text-slate-500">
                  فريق خدمة العملاء جاهز لمساعدتك في استكمال إجراءات طلبك على مدار الساعة.
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <button type="button" onClick={() => navigate("support")} className="rounded-xl border border-slate-300 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                    مركز المساعدة
                  </button>
                  <button type="button" onClick={() => navigate("status")} className="rounded-xl border border-slate-300 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                    متابعة حالة الطلب
                  </button>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}

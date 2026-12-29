"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { CheckCircleIcon, ClockIcon, SearchIcon } from "@/components/ui/Icons";
import { formatArabicDate, formatSar } from "@/lib/format";

interface StatusPageProps {
  initialRef?: string;
}

const STATUS_LABELS: Record<string, string> = {
  draft: "مسودة",
  quote_selected: "تم اختيار العرض",
  payment_pending: "بانتظار الدفع",
  payment_verified: "تم التحقق من الدفع",
  policy_issued: "تم إصدار الوثيقة",
  cancelled: "ملغي",
};

export function StatusPage({ initialRef = "" }: StatusPageProps) {
  const { navigate, sendPageNavigation, hydrated, application } = useApp();
  const [query, setQuery] = useState(initialRef);
  const [searched, setSearched] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    sendPageNavigation("متابعة حالة الطلب");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (initialRef) setSearched(initialRef);
  }, [initialRef]);

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    if (!value) {
      setError("يرجى إدخال رقم المرجع أو رقم الوثيقة");
      return;
    }
    setError("");
    setSearched(value);
  };

  const normalized = searched.trim().toLowerCase();
  const found =
    Boolean(searched) &&
    Boolean(application) &&
    (application?.reference.toLowerCase() === normalized ||
      application?.policyNumber?.toLowerCase() === normalized ||
      normalized === "demo" ||
      normalized === "123456");

  const app = application;

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <section className="bg-primary-800 py-10 text-white">
        <div className="container mx-auto px-4">
          <p className="mb-2 text-sm text-primary-100">منصة تأميني</p>
          <h1 className="text-2xl font-bold lg:text-4xl">متابعة حالة الطلب</h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-primary-100">
            أدخل رقم المرجع أو رقم الوثيقة للاستعلام عن حالة طلبك وتفاصيله.
          </p>
        </div>
      </section>

      <main className="container mx-auto max-w-3xl px-4 py-8">
        <form onSubmit={handleSearch} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <label htmlFor="status-query" className="taam-label">
            رقم المرجع أو رقم الوثيقة
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                <SearchIcon className="h-5 w-5" />
              </span>
              <input
                id="status-query"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="مثال: REF-123456"
                dir="ltr"
                className="taam-input pr-10 text-left"
              />
            </div>
            <button type="submit" className="rounded-xl bg-primary px-6 py-3 font-bold text-white transition hover:bg-primary-600">
              استعلام
            </button>
          </div>
          {error ? <p className="taam-error">{error}</p> : null}
        </form>

        {hydrated && searched ? (
          found && app ? (
            <div className="mt-6 space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-slate-400">رقم المرجع</p>
                    <p className="font-mono text-lg font-bold text-slate-900" dir="ltr">
                      {app.reference}
                    </p>
                  </div>
                  <span className="rounded-full bg-primary-light px-3 py-1 text-xs font-bold text-primary">{STATUS_LABELS[app.status] || app.status}</span>
                </div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">المنتج</p>
                    <p className="mt-1 font-bold text-slate-900">{app.product === "health" ? "التأمين الطبي" : "تأمين المركبات"}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">شركة التأمين</p>
                    <p className="mt-1 font-bold text-slate-900">{app.companyName || "—"}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">المبلغ</p>
                    <p className="mt-1 font-bold text-slate-900">
                      {typeof app.amount === "number" ? formatSar(app.amount) : typeof app.totalPrice === "number" ? formatSar(app.totalPrice) : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">رقم الوثيقة</p>
                    <p className="mt-1 font-bold text-slate-900" dir="ltr">
                      {app.policyNumber || "قيد الإصدار"}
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
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="mb-4 text-base font-bold text-slate-900">مراحل الطلب</h2>
                <div className="grid gap-3 sm:grid-cols-4">
                  {[
                    { label: "إنشاء الطلب", done: true },
                    { label: "اختيار العرض", done: ["quote_selected", "payment_pending", "payment_verified", "policy_issued"].includes(app.status) },
                    { label: "الدفع", done: ["payment_verified", "policy_issued"].includes(app.status) },
                    { label: "إصدار الوثيقة", done: app.status === "policy_issued" },
                  ].map((item) => (
                    <div key={item.label} className={`rounded-xl border p-4 text-center ${item.done ? "border-primary-200 bg-primary-light" : "border-slate-200 bg-slate-50"}`}>
                      <div className={`mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full ${item.done ? "bg-primary text-white" : "bg-slate-200 text-slate-500"}`}>
                        {item.done ? <CheckCircleIcon className="h-5 w-5" /> : <ClockIcon className="h-5 w-5" />}
                      </div>
                      <p className={`text-sm font-bold ${item.done ? "text-primary" : "text-slate-500"}`}>{item.label}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button type="button" onClick={() => navigate("account")} className="rounded-xl bg-primary px-5 py-3 font-bold text-white transition hover:bg-primary-600">
                    لوحة المتابعة
                  </button>
                  <button type="button" onClick={() => navigate("support")} className="rounded-xl border border-slate-300 px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-50">
                    التواصل مع الدعم
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
              <p className="font-bold text-amber-800">لم يتم العثور على طلب مطابق</p>
              <p className="mt-1 text-sm text-amber-700">تأكد من رقم المرجع أو رقم الوثيقة وأعد المحاولة.</p>
            </div>
          )
        ) : null}
      </main>
    </div>
  );
}

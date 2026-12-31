import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "تحميل تطبيق نفاذ",
};

export default function NafathDownloadPage() {
  return (
    <main className="container mx-auto max-w-3xl px-4 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">تحميل تطبيق نفاذ</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600">
          يمكنك استخدام تطبيق نفاذ لتأكيد طلبات التحقق أثناء إكمال طلب التأمين. اختر المنصة المناسبة
          لجهازك ثم أكمل خطوات التفعيل من داخل التطبيق.
        </p>

        <section id="ios" className="mt-8 scroll-mt-24 rounded-xl border border-slate-200 p-4">
          <h2 className="text-lg font-bold text-primary-800">أجهزة iPhone و iPad</h2>
          <div className="mt-3 flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/ios-ar.png" alt="App Store" className="h-12 w-auto" />
            <p className="text-sm leading-7 text-slate-600">
              افتح متجر التطبيقات الرسمي على جهازك وابحث عن تطبيق «نفاذ»، ثم ثبّته وسجّل الدخول.
            </p>
          </div>
        </section>

        <section id="android" className="mt-4 scroll-mt-24 rounded-xl border border-slate-200 p-4">
          <h2 className="text-lg font-bold text-primary-800">أجهزة Android</h2>
          <div className="mt-3 flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/android-ar.png" alt="Google Play" className="h-12 w-auto" />
            <p className="text-sm leading-7 text-slate-600">
              افتح متجر Google Play الرسمي على جهازك وابحث عن تطبيق «نفاذ»، ثم ثبّته وسجّل الدخول.
            </p>
          </div>
        </section>

        <div className="mt-8">
          <a href="/" className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white">
            العودة إلى الصفحة الرئيسية
          </a>
        </div>
      </div>
    </main>
  );
}

import Link from "next/link";

export default function NotFound() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-24 text-center">
      <div className="text-7xl font-bold text-primary">404</div>
      <h1 className="mt-4 text-2xl font-bold text-slate-900">الصفحة غير موجودة</h1>
      <p className="mt-2 text-slate-600">تحقق من الرابط أو عد إلى الصفحة الرئيسية.</p>
      <Link href="/" className="mt-6 inline-block rounded-xl bg-primary px-6 py-3 font-bold text-white transition hover:bg-primary-600">
        العودة للرئيسية
      </Link>
    </section>
  );
}

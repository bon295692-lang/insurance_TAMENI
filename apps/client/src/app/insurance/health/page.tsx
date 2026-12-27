import Link from "next/link";

export const metadata = { title: "التأمين الصحي" };

export default function HealthInsurancePage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-14">
      <span className="text-sm font-semibold text-brand-600">المنتجات</span>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">التأمين الصحي</h1>
      <p className="mt-4 max-w-2xl leading-8 text-slate-600">
        حلول صحية للأفراد والعائلات مع خطوات طلب واضحة ومتابعة لحالة الطلب.
      </p>
      <Link href="/quote/health" className="btn-primary mt-8">اطلب عرض سعر</Link>
    </section>
  );
}

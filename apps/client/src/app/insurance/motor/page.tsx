import Link from "next/link";

export const metadata = { title: "تأمين السيارات" };

export default function MotorInsurancePage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-14">
      <span className="text-sm font-semibold text-brand-600">المنتجات</span>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">تأمين السيارات</h1>
      <p className="mt-4 max-w-2xl leading-8 text-slate-600">
        اختر بين تأمين ضد الغير أو تأمين شامل، وأدخل بيانات سيارتك للحصول على العروض المتاحة.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {["ضد الغير", "شامل"].map((item) => (
          <div key={item} className="card p-5">
            <h2 className="font-semibold text-slate-900">{item}</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">تغطية واضحة وخيارات دفع آمنة عبر مزود معتمد.</p>
          </div>
        ))}
      </div>
      <Link href="/quote/motor" className="btn-primary mt-8">اطلب عرض سعر</Link>
    </section>
  );
}

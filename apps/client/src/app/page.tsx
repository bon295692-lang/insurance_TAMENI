import Link from "next/link";

const products = [
  {
    href: "/insurance/motor",
    title: "تأمين السيارات",
    description: "عروض تأمين ضد الغير والشامل مع اختيار الشركة المناسبة."
  },
  {
    href: "/insurance/health",
    title: "التأمين الصحي",
    description: "خيارات صحية للأفراد والعائلات مع خطوات واضحة."
  }
];

const steps = [
  { title: "أدخل بياناتك", text: "نموذج مختصر وواضح بدون تعقيد." },
  { title: "استلم العروض", text: "نعرض لك الخيارات المتاحة للمقارنة." },
  { title: "أكمل الطلب", text: "ادفع عبر مزود دفع معتمد وتابع حالتك." }
];

export default function HomePage() {
  return (
    <div>
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 md:grid-cols-2 md:items-center">
          <div>
            <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              تجربة تأمين رقمية
            </span>
            <h1 className="mt-5 text-4xl font-bold leading-tight text-slate-900 md:text-5xl">
              عروض تأمين واضحة، <span className="text-brand-500">بدون تعقيد.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-8 text-slate-600">
              قارن عروض تأمين السيارات والصحة، أرسل طلبك، وتابع حالته من مكان واحد.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/quote/motor" className="btn-primary">ابدأ عرض تأمين السيارة</Link>
              <Link href="/quote/health" className="btn-ghost">عرض التأمين الصحي</Link>
            </div>
          </div>
          <div className="card p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="text-sm font-semibold text-slate-900">ملخص تجربتك</div>
                <div className="mt-1 text-xs text-slate-500">بدون بيانات بطاقة أو رموز بنكية</div>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">آمن</span>
            </div>
            <div className="mt-4 space-y-4">
              {steps.map((step, index) => (
                <div key={step.title} className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-600">
                    {index + 1}
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{step.title}</div>
                    <div className="mt-1 text-sm text-slate-600">{step.text}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-slate-900">اختر المنتج</h2>
          <p className="mt-2 text-sm text-slate-600">ابدأ بالمنتج الأقرب لاحتياجك، ويمكنك التواصل معنا في أي وقت.</p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {products.map((product) => (
            <Link key={product.href} href={product.href} className="card p-6 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md">
              <h3 className="text-lg font-bold text-slate-900">{product.title}</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">{product.description}</p>
              <span className="mt-5 inline-flex text-sm font-semibold text-brand-600">تفاصيل المنتج ←</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

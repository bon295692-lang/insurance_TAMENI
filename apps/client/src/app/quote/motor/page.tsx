import { QuoteForm } from "@/components/QuoteForm";

export const metadata = { title: "عرض سعر تأمين السيارة" };

export default function MotorQuotePage() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-14">
      <span className="text-sm font-semibold text-brand-600">خطوة واحدة</span>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">عرض سعر تأمين السيارة</h1>
      <p className="mt-3 text-sm leading-7 text-slate-600">
        أدخل بياناتك الأساسية وبيانات السيارة. لا نطلب بيانات بطاقة أو رموز بنكية في هذه المرحلة.
      </p>
      <div className="mt-8">
        <QuoteForm />
      </div>
    </section>
  );
}

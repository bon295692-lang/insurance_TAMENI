export const metadata = { title: "نتيجة الدفع" };

export default function PaymentReturnPage() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-3xl font-bold text-slate-900">نتيجة الدفع</h1>
      <p className="mt-4 leading-8 text-slate-600">
        سيتم تحديث حالة الدفع بعد استلام تأكيد موقّع من مزود الدفع.
      </p>
    </section>
  );
}

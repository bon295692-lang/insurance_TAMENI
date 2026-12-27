export const metadata = { title: "الدفع" };

export default function CheckoutPage() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-3xl font-bold text-slate-900">الدفع</h1>
      <p className="mt-4 leading-8 text-slate-600">
        سيتم تحويلك إلى صفحة الدفع المستضافة لدى مزود الدفع المعتمد. لا تُدخل بيانات بطاقتك في صفحات هذا الموقع.
      </p>
    </section>
  );
}

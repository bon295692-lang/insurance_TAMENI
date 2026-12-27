export const metadata = { title: "متابعة الطلب" };

export default async function StatusPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return (
    <section className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-3xl font-bold text-slate-900">متابعة الطلب</h1>
      <p className="mt-4 leading-8 text-slate-600">
        رقم المرجع: <span dir="ltr" className="font-mono text-slate-900">{ref}</span>
      </p>
      <p className="mt-2 text-sm text-slate-500">سيتم عرض حالة الطلب بعد التحقق من رقم المرجع.</p>
    </section>
  );
}

"use client";

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section role="alert" className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <div className="taam-card w-full">
        <h1 className="text-xl font-bold text-slate-900">حدث خطأ أثناء تحميل الصفحة</h1>
        <p className="mt-2 text-sm leading-7 text-slate-600">
          نعتذر عن ذلك. يمكنك إعادة المحاولة، وإذا استمرت المشكلة تواصل مع الدعم.
        </p>
        {error?.digest ? <p className="mt-2 text-xs text-slate-400" dir="ltr">Reference: {error.digest}</p> : null}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={reset} className="taam-btn taam-btn--primary">
            إعادة المحاولة
          </button>
          <a href="/" className="taam-btn taam-btn--outline">
            العودة للرئيسية
          </a>
        </div>
      </div>
    </section>
  );
}

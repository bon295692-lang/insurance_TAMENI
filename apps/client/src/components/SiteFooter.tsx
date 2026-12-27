import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
        <div>
          <div className="text-lg font-bold text-brand-600">تأميني</div>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            تجربة رقمية بسيطة لطلب عروض التأمين ومتابعة الطلب بأمان.
          </p>
        </div>
        <div className="text-sm text-slate-600">
          <div className="mb-3 font-semibold text-slate-900">المنتجات</div>
          <div className="space-y-2">
            <Link className="block hover:text-brand-600" href="/insurance/motor">تأمين السيارات</Link>
            <Link className="block hover:text-brand-600" href="/insurance/health">التأمين الصحي</Link>
          </div>
        </div>
        <div className="text-sm text-slate-600">
          <div className="mb-3 font-semibold text-slate-900">قانوني</div>
          <div className="space-y-2">
            <Link className="block hover:text-brand-600" href="/legal/privacy">سياسة الخصوصية</Link>
            <Link className="block hover:text-brand-600" href="/support">الدعم</Link>
          </div>
        </div>
      </div>
      <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} تأميني — جميع الحقوق محفوظة
      </div>
    </footer>
  );
}

import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 p-4 text-center" dir="rtl">
      <div>
        <div className="text-6xl font-bold text-brand-500">404</div>
        <h1 className="mt-3 text-xl font-bold text-slate-900">الصفحة غير موجودة</h1>
        <Link className="btn-primary mt-5" to="/dashboard">العودة للوحة التحكم</Link>
      </div>
    </div>
  );
}

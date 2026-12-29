import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4" dir="rtl">
      <div className="bg-white border border-gray-200 rounded-md shadow-sm p-6 w-full max-w-sm text-center">
        <div className="text-lg font-semibold text-gray-900 mb-2">الصفحة غير موجودة</div>
        <p className="text-sm text-gray-500 mb-4">الرابط المطلوب غير متاح في لوحة التحكم.</p>
        <Link to="/dashboard" className="inline-flex px-4 py-2 rounded-md bg-blue-600 text-white text-sm hover:bg-blue-700 transition-colors">
          العودة إلى لوحة التحكم
        </Link>
      </div>
    </div>
  );
}

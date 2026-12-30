import { Link } from "react-router-dom";
import { useAdminI18n } from "../context/LanguageContext";

export function NotFoundPage() {
  const { t } = useAdminI18n();
  return (
    <div className="admin-login-page">
      <main className="admin-login-card text-center">
        <div className="text-4xl font-extrabold text-blue-600 mb-2" aria-hidden="true">404</div>
        <h1 className="text-lg font-bold text-gray-900 mb-2">{t("الصفحة غير موجودة")}</h1>
        <p className="text-sm text-gray-500 mb-4">{t("الرابط المطلوب غير متاح في لوحة التحكم.")}</p>
        <Link to="/dashboard" className="btn-primary">
          {t("العودة إلى لوحة التحكم")}
        </Link>
      </main>
    </div>
  );
}

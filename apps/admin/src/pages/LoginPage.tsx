import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";
import { EyeOffIcon, GlobeIcon, ShieldIcon } from "../components/AdminIcons";
import { ui } from "../components/AdminUI";

function safeNextPath(value: string | null): string {
  if (!value) return "/dashboard";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) return "/dashboard";
  return value;
}

export function LoginPage() {
  const { admin, login } = useAuth();
  const { t, language, toggleLanguage } = useAdminI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const expired = searchParams.get("expired") === "1";
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [totp, setTotp] = useState("");

  if (admin) return <Navigate to={nextPath} replace />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const totpCode = String(form.get("totpCode") ?? "").trim();
    if (!/^\d{6}$/.test(totpCode)) {
      setMessage(t("رمز التحقق يجب أن يكون 6 أرقام"));
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await login({
        username: String(form.get("username") ?? "").trim(),
        password: String(form.get("password") ?? ""),
        totpCode
      });
      navigate(nextPath, { replace: true });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("بيانات الدخول غير صحيحة"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-login-page">
      <div className="admin-login-toolbar">
        <button type="button" className="admin-language-toggle" onClick={toggleLanguage} aria-label={t("تبديل اللغة")}>
          <GlobeIcon className="w-4 h-4" />
          <span>{language === "ar" ? "EN" : "عربي"}</span>
        </button>
      </div>
      <main className="admin-login-card">
        <div className="admin-login-brand">
          <span className="admin-login-logo" aria-hidden="true">
            <ShieldIcon className="w-6 h-6" />
          </span>
          <div>
            <h1>{t("تسجيل دخول المشرف")}</h1>
            <p>{t("لوحة الإدارة")} · {t("تأمين")}</p>
          </div>
        </div>

        {expired ? (
          <div className="admin-readonly-banner" role="status">
            {t("انتهت جلسة المشرف. يرجى تسجيل الدخول مرة أخرى.")}
          </div>
        ) : null}
        {message ? <div className="admin-login-error" role="alert">{message}</div> : null}

        <form onSubmit={onSubmit} className="admin-login-form" noValidate>
          <div className="admin-login-field">
            <label htmlFor="admin-username">{t("اسم المستخدم")}</label>
            <input
              id="admin-username"
              name="username"
              type="text"
              autoComplete="username"
              required
              minLength={3}
              maxLength={64}
              className={ui.input}
              placeholder={t("اسم المستخدم")}
            />
          </div>
          <div className="admin-login-field">
            <label htmlFor="admin-password">{t("كلمة المرور")}</label>
            <div className="relative">
              <input
                id="admin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                minLength={8}
                maxLength={200}
                className={`${ui.input} pe-11`}
                placeholder={t("كلمة المرور")}
              />
              <button
                type="button"
                className="admin-login-eye"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "إخفاء كلمة المرور" : "عرض كلمة المرور"}
                title={showPassword ? "إخفاء كلمة المرور" : "عرض كلمة المرور"}
              >
                <EyeOffIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="admin-login-field">
            <label htmlFor="admin-totp">{t("رمز التحقق (TOTP)")}</label>
            <input
              id="admin-totp"
              name="totpCode"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              value={totp}
              onChange={(event) => setTotp(event.target.value.replace(/\D/g, "").slice(0, 6))}
              dir="ltr"
              className={`${ui.input} text-center font-mono tracking-[0.3em]`}
              placeholder="000000"
            />
            <span className="admin-login-hint">{t("المصادقة الثنائية إلزامية لحساب المشرف.")}</span>
          </div>
          <button type="submit" className={`${ui.primaryButton} w-full admin-login-submit`} disabled={busy}>
            {busy ? t("جاري الدخول...") : t("دخول")}
          </button>
        </form>
      </main>
    </div>
  );
}

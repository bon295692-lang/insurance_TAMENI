import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { admin, login } = useAuth();
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  if (admin) return <Navigate to="/dashboard" replace />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      await login({
        username: String(form.get("username") ?? ""),
        password: String(form.get("password") ?? ""),
        totpCode: String(form.get("totpCode") ?? "")
      });
      navigate("/dashboard", { replace: true });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر تسجيل الدخول");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 p-4" dir="rtl">
      <div className="card w-full max-w-md p-6">
        <div className="flex items-center gap-2 text-lg font-bold text-brand-600">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-500 text-white">ت</span>
          تأميني
        </div>
        <h1 className="mt-6 text-xl font-bold text-slate-900">دخول لوحة التحكم</h1>
        <p className="mt-2 text-sm text-slate-500">الدخول مخصص للمشرفين المصرح لهم.</p>

        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">اسم المستخدم</span>
            <input className="field" name="username" autoComplete="username" required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">كلمة المرور</span>
            <input className="field" name="password" type="password" autoComplete="current-password" required minLength={8} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">رمز التحقق (TOTP)</span>
            <input className="field text-center font-mono tracking-[0.35em]" name="totpCode" inputMode="numeric" pattern="\d{6}" maxLength={6} required dir="ltr" />
          </label>
          <button className="btn-primary w-full" type="submit" disabled={busy}>
            {busy ? "جارٍ الدخول..." : "دخول"}
          </button>
          {message ? <p className="text-sm text-red-600">{message}</p> : null}
        </form>

        <div className="mt-5 text-center text-xs text-slate-500">
          <Link className="hover:text-brand-600" to="/">العودة للموقع</Link>
        </div>
      </div>
    </div>
  );
}

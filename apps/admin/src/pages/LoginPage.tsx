import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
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
      setMessage(error instanceof Error ? error.message : "بيانات الدخول غير صحيحة");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 ui-login-page" dir="rtl">
      <form onSubmit={onSubmit} className="bg-white shadow-lg rounded-lg p-6 w-full max-w-sm space-y-3 ui-login-form">
        <h1 className="text-xl font-bold text-center mb-2">تسجيل دخول المشرف</h1>
        {message ? <div className="text-red-600 text-sm text-center" role="alert">{message}</div> : null}
        <div>
          <label className="block text-sm mb-1" htmlFor="admin-username">اسم المستخدم</label>
          <input id="admin-username" name="username" type="text" autoComplete="username" required />
        </div>
        <div>
          <label className="block text-sm mb-1" htmlFor="admin-password">كلمة المرور</label>
          <input id="admin-password" name="password" type="password" autoComplete="current-password" required minLength={8} />
        </div>
        <div>
          <label className="block text-sm mb-1" htmlFor="admin-totp">رمز التحقق (TOTP)</label>
          <input
            id="admin-totp"
            name="totpCode"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            dir="ltr"
            className="text-center font-mono tracking-[0.3em]"
          />
        </div>
        <button
          type="submit"
          className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50"
          disabled={busy}
        >
          {busy ? "جاري الدخول..." : "دخول"}
        </button>
      </form>
    </div>
  );
}

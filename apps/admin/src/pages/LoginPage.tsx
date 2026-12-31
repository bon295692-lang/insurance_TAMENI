import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";

function safeNextPath(value: string | null): string {
  if (!value) return "/dashboard";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) return "/dashboard";
  return value;
}

export function LoginPage() {
  const { admin, login } = useAuth();
  const { language } = useAdminI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const expired = searchParams.get("expired") === "1";
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  if (admin) return <Navigate to={nextPath} replace />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await login({ username, password });
      navigate(nextPath, { replace: true });
    } catch {
      setMessage("بيانات الدخول غير صحيحة");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-gray-50"
      data-language={language}
      data-session-expired={expired ? "1" : undefined}
    >
      <form
        onSubmit={onSubmit}
        className="bg-white shadow-lg rounded-lg p-6 w-full max-w-sm space-y-4"
      >
        <h1 className="text-xl font-bold text-center mb-2">تسجيل دخول المشرف</h1>
        {message ? <div className="text-red-600 text-sm text-center">{message}</div> : null}
        <div>
          <label className="block text-sm mb-1">اسم المستخدم</label>
          <input
            type="text"
            className="w-full border rounded px-2 py-1"
            value={username}
            autoComplete="username"
            onChange={(event) => setUsername(event.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm mb-1">كلمة المرور</label>
          <input
            type="password"
            className="w-full border rounded px-2 py-1"
            value={password}
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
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

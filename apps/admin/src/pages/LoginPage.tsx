import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

export function LoginPage() {
  const [message, setMessage] = useState("");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("تسجيل دخول المشرفين سيُفعّل في مرحلة P3 مع TOTP وجلسات آمنة.");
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
            <input className="field" name="password" type="password" autoComplete="current-password" required />
          </label>
          <button className="btn-primary w-full" type="submit">دخول</button>
          {message ? <p className="text-sm text-amber-700">{message}</p> : null}
        </form>

        <div className="mt-5 text-center text-xs text-slate-500">
          <Link className="hover:text-brand-600" to="/">العودة للموقع</Link>
        </div>
      </div>
    </div>
  );
}

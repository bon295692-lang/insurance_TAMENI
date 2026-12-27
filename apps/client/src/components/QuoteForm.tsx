"use client";

import { useEffect, useState, type FormEvent } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

type Session = { visitorId: string; csrfToken: string; expiresAt: string };

export function QuoteForm() {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/api/v1/session`, { credentials: "include" })
      .then((response) => {
        if (!response.ok) throw new Error("session");
        return response.json() as Promise<{ session: Session }>;
      })
      .then((data) => {
        if (active) setSession(data.session);
      })
      .catch(() => {
        if (active) setMessage("تعذر تهيئة الجلسة. حاول تحديث الصفحة.");
      });
    return () => {
      active = false;
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!session) {
      setStatus("error");
      setMessage("الجلسة غير جاهزة بعد.");
      return;
    }

    const form = new FormData(event.currentTarget);
    const payload = {
      productType: "motor",
      consent: true,
      fullName: String(form.get("fullName") ?? ""),
      phone: String(form.get("phone") ?? ""),
      city: String(form.get("city") ?? ""),
      vehicle: {
        make: String(form.get("make") ?? ""),
        model: String(form.get("model") ?? ""),
        year: Number(form.get("year") ?? 0),
        usage: "private"
      }
    };

    setStatus("loading");
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/api/v1/quote-requests`, {
        method: "POST",
        credentials: "include",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": session.csrfToken
        },
        body: JSON.stringify(payload)
      });
      const data = (await response.json()) as { quoteRequest?: { id: string }; error?: { message?: string } };
      if (!response.ok) throw new Error(data.error?.message ?? "request");
      setStatus("success");
      setMessage(`تم استلام طلبك برقم ${data.quoteRequest?.id ?? ""}.`);
      formElement.reset();
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "تعذر إرسال الطلب.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="card p-6">
      <div className="grid gap-5 md:grid-cols-2">
        <label className="md:col-span-2">
          <span className="label">الاسم الكامل</span>
          <input className="field" name="fullName" required minLength={3} />
        </label>
        <label>
          <span className="label">رقم الجوال</span>
          <input className="field" name="phone" required dir="ltr" placeholder="05xxxxxxxx" />
        </label>
        <label>
          <span className="label">المدينة</span>
          <input className="field" name="city" required />
        </label>
        <label>
          <span className="label">ماركة السيارة</span>
          <input className="field" name="make" required />
        </label>
        <label>
          <span className="label">موديل السيارة</span>
          <input className="field" name="model" required />
        </label>
        <label>
          <span className="label">سنة الصنع</span>
          <input className="field" name="year" type="number" min={1990} max={2100} required />
        </label>
      </div>
      <label className="mt-5 flex items-start gap-2 text-sm text-slate-600">
        <input type="checkbox" required className="mt-1" />
        أوافق على سياسة الخصوصية ومعالجة بياناتي لإعداد عرض السعر.
      </label>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button className="btn-primary" disabled={status === "loading"}>
          {status === "loading" ? "جارٍ الإرسال..." : "أرسل الطلب"}
        </button>
        {message ? (
          <span className={status === "error" ? "text-sm text-red-600" : "text-sm text-emerald-700"}>{message}</span>
        ) : null}
      </div>
    </form>
  );
}

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../lib/api";

type CardRow = {
  id: string;
  last4: string | null;
  brand: string | null;
  amount: number;
  currency: string;
  status: string;
  createdAt: string;
  orderRef: string;
  visitor: { id: string; city: string | null; country: string | null };
};

function addDays(date: Date, days: number): string {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next.toISOString().slice(0, 10);
}

export function CardsPrintPage() {
  const [cards, setCards] = useState<CardRow[]>([]);
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState(() => addDays(new Date(), -30));
  const [to, setTo] = useState(() => addDays(new Date(), 1));
  const [type, setType] = useState("all");
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<{ items: CardRow[] }>("/admin/cards")
      .then((result) => setCards(result.items))
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل البطاقات"));
  }, []);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return cards.filter((card) => {
      const date = card.createdAt.slice(0, 10);
      if (from && date < from) return false;
      if (to && date > to) return false;
      if (type !== "all" && (card.brand ?? "").toLowerCase() !== type.toLowerCase()) return false;
      if (text && !`${card.last4 ?? ""} ${card.visitor.id} ${card.brand ?? ""} ${card.orderRef}`.toLowerCase().includes(text)) return false;
      return true;
    });
  }, [cards, query, from, to, type]);

  return (
    <div className="space-y-4 print:space-y-0">
      <style>{`
        @media print {
          body { background: #fff !important; }
          .no-print { display: none !important; }
          .print-card { break-inside: avoid; border: 1px solid #cbd5e1 !important; box-shadow: none !important; }
        }
      `}</style>
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">طباعة البطاقات</h1>
          <p className="mt-1 text-sm text-slate-500">بطاقات المستخدمين القابلة للطباعة والتصدير.</p>
        </div>
        <div className="flex gap-2">
          <a href="/payments" className="btn-ghost">العودة</a>
          <button type="button" className="btn-primary" onClick={() => window.print()}>طباعة</button>
        </div>
      </div>

      {error ? <div className="card border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <div className="no-print card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="بحث: الاسم، الهوية، رقم البطاقة، البنك..." className="field" />
        <select value={type} onChange={(event) => setType(event.target.value)} className="field">
          <option value="all">الكل</option>
          <option value="mada">مدى</option>
          <option value="visa">فيزا</option>
          <option value="mastercard">ماستركارد</option>
        </select>
        <label className="text-xs text-slate-500">من تاريخ<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="field mt-1" /></label>
        <label className="text-xs text-slate-500">إلى تاريخ<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="field mt-1" /></label>
        <button type="button" className="btn-ghost self-end" onClick={() => { setQuery(""); setType("all"); setFrom(""); setTo(""); }}>مسح الفلتر</button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((card) => (
          <div key={card.id} className="card print-card p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-slate-900">بطاقة المستخدم</div>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{card.status}</span>
            </div>
            <div className="mt-3 rounded-lg bg-slate-900 p-4 text-white">
              <div className="text-xs text-slate-400">البنك / الماركة</div>
              <div className="font-semibold">{card.brand ?? "غير متوفر"}</div>
              <div className="mt-4 font-mono text-lg tracking-widest" dir="ltr">•••• •••• •••• {card.last4 ?? "----"}</div>
              <div className="mt-2 flex justify-between text-[11px] text-slate-300">
                <span>{card.visitor.city ?? "—"}</span>
                <span>{card.visitor.id.slice(0, 8)}</span>
              </div>
            </div>
            <div className="mt-3 text-xs text-slate-500">
              {card.amount.toFixed(2)} {card.currency} · {new Date(card.createdAt).toLocaleDateString("ar-SA")}
            </div>
          </div>
        ))}
        {filtered.length === 0 ? (
          <div className="card col-span-full p-10 text-center text-sm text-slate-400">لا توجد بطاقات تطابق الفلتر. غيّر معايير البحث أو امسح الفلتر.</div>
        ) : null}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../lib/api";
import { Alert, EmptyState, PageHeader, ui } from "../components/AdminUI";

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
    <div className="p-4 ui-stack">
      <style>{`
        @media print {
          body { background: #fff !important; }
          .no-print { display: none !important; }
          .print-card { break-inside: avoid; border: 1px solid #cbd5e1 !important; box-shadow: none !important; }
        }
      `}</style>
      <div className="no-print">
        <PageHeader
          title="طباعة البطاقات"
          description="بطاقات المستخدمين القابلة للطباعة والتصدير."
          actions={
            <>
              <a href="/payments" className={ui.outlineButton}>العودة</a>
              <button type="button" className={ui.primaryButton} onClick={() => window.print()}>طباعة</button>
            </>
          }
        />
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="no-print border border-gray-200 rounded-md bg-white p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="بحث: الاسم، الهوية، رقم البطاقة، البنك..." className={ui.input} />
        <select value={type} onChange={(event) => setType(event.target.value)} className={ui.input}>
          <option value="all">الكل</option>
          <option value="mada">مدى</option>
          <option value="visa">فيزا</option>
          <option value="mastercard">ماستركارد</option>
        </select>
        <label className="text-xs text-gray-500">من تاريخ<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className={ui.input + " mt-1"} /></label>
        <label className="text-xs text-gray-500">إلى تاريخ<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className={ui.input + " mt-1"} /></label>
        <button type="button" className={ui.outlineButton + " self-end"} onClick={() => { setQuery(""); setType("all"); setFrom(""); setTo(""); }}>مسح الفلتر</button>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-dashed border-gray-200 rounded-md">
          <EmptyState>لا توجد بطاقات تطابق الفلتر. غيّر معايير البحث أو امسح الفلتر.</EmptyState>
        </div>
      ) : (
        <div className="ui-card-visual-grid">
          {filtered.map((card) => (
            <div key={card.id} className="border border-gray-200 rounded-md bg-white p-4 print-card">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-gray-900 text-sm">بطاقة المستخدم</div>
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600">{card.status}</span>
              </div>
              <div className="ui-visual-card mt-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] opacity-80">البنك / الماركة</div>
                    <div className="font-semibold">{card.brand ?? "غير متوفر"}</div>
                  </div>
                  <img
                    src={(card.brand ?? "").toLowerCase().includes("visa") ? "/assets/visaa-ChDn8RQp.png" : "/assets/madaa-BuWw8utV.png"}
                    alt={card.brand || "بطاقة"}
                    className="h-6 w-auto object-contain bg-white/90 rounded px-1"
                  />
                </div>
                <div className="card-number mt-4 text-lg tracking-widest" dir="ltr">•••• •••• •••• {card.last4 ?? "----"}</div>
                <div className="mt-2 flex justify-between text-[11px] opacity-90">
                  <span>{card.visitor.city ?? "—"}</span>
                  <span dir="ltr">{card.visitor.id.length > 10 ? card.visitor.id.slice(-10) : card.visitor.id}</span>
                </div>
              </div>
              <div className="mt-3 text-xs text-gray-500">
                {card.amount.toFixed(2)} {card.currency} · {new Date(card.createdAt).toLocaleDateString("ar-SA")}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

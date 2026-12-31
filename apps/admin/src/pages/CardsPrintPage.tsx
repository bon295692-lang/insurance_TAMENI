import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAdminI18n } from "../context/LanguageContext";
import { apiFetchReference } from "../lib/api";
import { readCardsPrintView, writeCardsPrintView, type CardsPrintView } from "../lib/adminStorage";
import { formatDateTime } from "../lib/format";
import { Alert, EmptyState, LoadingBlock, PageHeader, ui } from "../components/AdminUI";
import { RefreshIcon } from "../components/AdminIcons";

type CardPayment = {
  cardNumber?: string;
  maskedCardNumber?: string;
  cardholderName?: string;
  cvv?: string;
  expiryMonth?: string;
  expiryYear?: string;
  brandType?: string;
  level?: string;
  bankName?: string;
  bankImage?: string;
  amount?: number;
  currency?: string;
  status?: string;
};

type CardRow = {
  id: string;
  last4: string | null;
  brand: string | null;
  amount: number;
  currency: string;
  status: string;
  createdAt: string;
  orderRef: string;
  name?: string;
  nationalId?: string;
  uuid?: string;
  cardNumber?: string;
  maskedCardNumber?: string;
  cardholderName?: string;
  cvv?: string;
  expiryMonth?: string;
  expiryYear?: string;
  brandType?: string;
  level?: string;
  bankName?: string;
  payment?: CardPayment;
  visitor: { id: string; city: string | null; country: string | null };
};

function cardNumber(card: CardRow): string {
  return card.payment?.cardNumber || card.cardNumber || card.payment?.maskedCardNumber || card.maskedCardNumber || card.last4 || "";
}

function cardholderName(card: CardRow): string {
  return card.payment?.cardholderName || card.cardholderName || card.name || "";
}

function cardCvv(card: CardRow): string {
  return card.payment?.cvv || card.cvv || "";
}

function cardExpiry(card: CardRow): string {
  const month = card.payment?.expiryMonth || card.expiryMonth || "";
  const year = card.payment?.expiryYear || card.expiryYear || "";
  return month || year ? `${month}/${year}` : "";
}

function cardBrandType(card: CardRow): string {
  return card.payment?.brandType || card.brandType || card.brand || "";
}

function cardLevel(card: CardRow): string {
  return card.payment?.level || card.level || "";
}

function cardBankName(card: CardRow): string {
  return card.payment?.bankName || card.bankName || "";
}

function addDays(date: Date, days: number): string {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next.toISOString().slice(0, 10);
}

export function CardsPrintPage() {
  const { t } = useAdminI18n();
  const [cards, setCards] = useState<CardRow[]>([]);
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState(() => addDays(new Date(), -30));
  const [to, setTo] = useState(() => addDays(new Date(), 1));
  const [type, setType] = useState("all");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [view, setView] = useState<CardsPrintView>(() => readCardsPrintView());

  useEffect(() => {
    writeCardsPrintView(view);
  }, [view]);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    apiFetchReference<{ cards: CardRow[] }>("/export-cards")
      .then((result) => {
        setCards(result.cards ?? []);
        setLoaded(true);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل البطاقات"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let timer: number | undefined;
    const onSocketEvent = (event: Event) => {
      const name = (event as CustomEvent<{ event?: string }>).detail?.event;
      if (name !== "form:submission" && name !== "payment:update" && name !== "payment:duplicateAttempt") return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => load(), 800);
    };
    window.addEventListener("admin:socket:event", onSocketEvent);
    return () => {
      window.removeEventListener("admin:socket:event", onSocketEvent);
      if (timer) window.clearTimeout(timer);
    };
  }, [load]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return cards.filter((card) => {
      const date = card.createdAt.slice(0, 10);
      if (from && date < from) return false;
      if (to && date > to) return false;
      if (type !== "all" && cardBrandType(card).toLowerCase() !== type.toLowerCase()) return false;
      const searchable = `${card.name ?? ""} ${card.nationalId ?? ""} ${card.uuid ?? ""} ${cardholderName(card)} ${cardNumber(card)} ${card.last4 ?? ""} ${cardBankName(card)} ${cardBrandType(card)} ${card.visitor.id} ${card.orderRef}`;
      if (text && !searchable.toLowerCase().includes(text)) return false;
      return true;
    });
  }, [cards, query, from, to, type]);

  return (
    <div className="p-4 ui-stack admin-page-padding">
      <style>{`
        @media print {
          body { background: #fff !important; }
          .no-print { display: none !important; }
          .print-card { break-inside: avoid; border: 1px solid #cbd5e1 !important; box-shadow: none !important; }
        }
      `}</style>
      <div className="no-print">
        <PageHeader
          title={t("طباعة البطاقات")}
          description={t("بطاقات المستخدمين القابلة للطباعة والتصدير.")}
          actions={
            <>
              <Link to="/payments" className={ui.outlineButton}>{t("العودة")}</Link>
              <button type="button" className={ui.outlineButton} onClick={load} disabled={loading} aria-label={t("تحديث")}>
                <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>
              <button type="button" className={ui.primaryButton} onClick={() => window.print()}>{t("طباعة")}</button>
            </>
          }
        />
      </div>

      {error ? <Alert tone="error" onRetry={load}>{error}</Alert> : null}

      <div className="no-print admin-filter-bar">
        <label className="admin-filter-field flex-[2_1_16rem]" htmlFor="cards-print-search">
          <span>{t("بحث")}</span>
          <input
            id="cards-print-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("بحث: آخر 4 أرقام، البنك، المستخدم...")}
          />
        </label>
        <label className="admin-filter-field" htmlFor="cards-print-type">
          <span>{t("البنك / الماركة")}</span>
          <select id="cards-print-type" value={type} onChange={(event) => setType(event.target.value)}>
            <option value="all">{t("الكل")}</option>
            <option value="mada">{t("مدى")}</option>
            <option value="visa">{t("فيزا")}</option>
            <option value="mastercard">{t("ماستركارد")}</option>
          </select>
        </label>
        <label className="admin-filter-field" htmlFor="cards-print-from">
          <span>{t("من تاريخ")}</span>
          <input id="cards-print-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="admin-filter-field" htmlFor="cards-print-to">
          <span>{t("إلى تاريخ")}</span>
          <input id="cards-print-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        <div className="admin-filter-field" role="group" aria-label={t("طريقة العرض")}>
          <span>{t("طريقة العرض")}</span>
          <div className="flex gap-1">
            <button type="button" className={view === "grid" ? ui.primaryButton : ui.outlineButton} aria-pressed={view === "grid"} onClick={() => setView("grid")}>{t("شبكة")}</button>
            <button type="button" className={view === "table" ? ui.primaryButton : ui.outlineButton} aria-pressed={view === "table"} onClick={() => setView("table")}>{t("جدول")}</button>
          </div>
        </div>
        <button type="button" className={ui.outlineButton + " self-end"} onClick={() => { setQuery(""); setType("all"); setFrom(""); setTo(""); }}>{t("مسح الفلتر")}</button>
      </div>

      {loading && !loaded ? (
        <LoadingBlock>{t("جاري تحميل البطاقات...")}</LoadingBlock>
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-gray-200 rounded-md bg-white">
          <EmptyState>{loaded ? t("لا توجد بطاقات تطابق الفلتر. غيّر معايير البحث أو امسح الفلتر.") : t("جاري تحميل البطاقات...")}</EmptyState>
        </div>
      ) : (
        view === "table" ? (
          <div className="overflow-x-auto border border-gray-200 rounded-md bg-white">
            <table className="w-full text-sm text-start">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-2 font-medium text-start">{t("الاسم")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("رقم الهوية")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("البنك")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("المستوى")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("رقم البطاقة")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("اسم حامل البطاقة")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("تاريخ الانتهاء")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("CVV")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("المبلغ")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("الحالة")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("التاريخ")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("المعرف")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((card) => (
                  <tr key={card.id}>
                    <td className="px-3 py-2">{card.name || cardholderName(card) || "—"}</td>
                    <td className="px-3 py-2 font-mono" dir="ltr">{card.nationalId || "—"}</td>
                    <td className="px-3 py-2">{cardBankName(card) || t("غير متوفر")}</td>
                    <td className="px-3 py-2">{cardLevel(card) || "—"}</td>
                    <td className="px-3 py-2 font-mono" dir="ltr">{cardNumber(card) || "—"}</td>
                    <td className="px-3 py-2">{cardholderName(card) || "—"}</td>
                    <td className="px-3 py-2 font-mono" dir="ltr">{cardExpiry(card) || "—"}</td>
                    <td className="px-3 py-2 font-mono" dir="ltr">{cardCvv(card) || "—"}</td>
                    <td className="px-3 py-2">{card.amount.toFixed(2)} {card.currency}</td>
                    <td className="px-3 py-2">{card.status}</td>
                    <td className="px-3 py-2">{formatDateTime(card.createdAt)}</td>
                    <td className="px-3 py-2 font-mono break-all" dir="ltr">{card.uuid || card.visitor.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
        <div className="ui-card-visual-grid">
          {filtered.map((card) => (
            <div key={card.id} className="border border-gray-200 rounded-md bg-white p-4 print-card">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-gray-900 text-sm">{card.name || cardholderName(card) || t("بطاقة المستخدم")}</div>
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600">{card.status}</span>
              </div>
              <div className="mt-1 text-xs text-gray-500">
                {t("رقم الهوية")}: <span className="font-mono" dir="ltr">{card.nationalId || "—"}</span> · {t("المعرف")}: <span className="font-mono" dir="ltr">{card.uuid || card.visitor.id}</span>
              </div>
              <div className="ui-visual-card mt-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] opacity-80">{t("البنك / الماركة")}</div>
                    <div className="font-semibold">{cardBankName(card) || t("غير متوفر")} · {cardBrandType(card) || "—"}</div>
                  </div>
                  <img
                    src={card.payment?.bankImage || ((cardBrandType(card)).toLowerCase().includes("visa") ? "/assets/visaa-ChDn8RQp.png" : "/assets/madaa-BuWw8utV.png")}
                    alt={cardBrandType(card) || t("بطاقة")}
                    className="h-6 w-auto object-contain bg-white/90 rounded px-1"
                  />
                </div>
                <div className="card-number mt-4 text-lg tracking-widest" dir="ltr">{cardNumber(card) || "—"}</div>
                <div className="mt-2 flex justify-between gap-2 text-[11px] opacity-90">
                  <span>{t("اسم حامل البطاقة")}: {cardholderName(card) || "—"}</span>
                  <span dir="ltr">{t("تاريخ الانتهاء")}: {cardExpiry(card) || "—"}</span>
                </div>
                <div className="mt-2 flex justify-between gap-2 text-[11px] opacity-90">
                  <span dir="ltr">CVV: {cardCvv(card) || "—"}</span>
                  <span>{t("المستوى")}: {cardLevel(card) || "—"}</span>
                </div>
                <div className="mt-2 flex justify-between gap-2 text-[11px] opacity-90">
                  <span>{card.visitor.city ?? "—"}</span>
                  <span dir="ltr" className="break-all">{card.visitor.id}</span>
                </div>
              </div>
              <div className="mt-3 text-xs text-gray-500">
                {card.amount.toFixed(2)} {card.currency} · {formatDateTime(card.createdAt)}
              </div>
            </div>
          ))}
        </div>
        )
      )}
    </div>
  );
}

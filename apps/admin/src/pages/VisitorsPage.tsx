import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { Alert, EmptyState, ui } from "../components/AdminUI";
import {
  BookmarkIcon, CheckBubbleIcon, ChatIcon, CloseIcon, EyeOffIcon, PinIcon, RefreshIcon,
  TrashIcon, UserIcon
} from "../components/AdminIcons";

type VisitorItem = {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  ipHash: string | null;
  country: string | null;
  city: string | null;
  device: string | null;
  status: string;
  hasSession: boolean;
  formsCount: number;
  chatsCount: number;
  hasPaymentCard: boolean;
  card: { last4: string | null; brand: string | null; status: string; amount: number; createdAt: string } | null;
  name: string;
  phone: string;
  nationalId: string;
  productType: string | null;
  currentPage: string;
  statusNote: string;
};
type VisitorForm = { id: string; title: string; step: string; createdAt: string; status: string; formData?: unknown };
type VisitorsResponse = { items: VisitorItem[] };

const statusLabels: Record<string, string> = { active: "نشط", blocked: "محظور", archived: "مؤرشف" };

function isOnline(visitor: VisitorItem) {
  return visitor.status === "active" && visitor.hasSession;
}

function cardLogo(brand: string | null) {
  return (brand ?? "").toLowerCase().includes("visa")
    ? "/assets/visaa-ChDn8RQp.png"
    : "/assets/madaa-BuWw8utV.png";
}

export function VisitorsPage() {
  const { csrfToken } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("query") ?? "";
  const [items, setItems] = useState<VisitorItem[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<VisitorItem | null>(null);
  const [selectedForms, setSelectedForms] = useState<VisitorForm[]>([]);
  const [detailTab, setDetailTab] = useState<"forms" | "sp">("forms");
  const [multiSelect, setMultiSelect] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(new Set());

  const load = useCallback((search = query) => {
    setLoading(true);
    setError("");
    apiFetch<VisitorsResponse>(`/admin/visitors?limit=200${search.trim() ? `&query=${encodeURIComponent(search.trim())}` : ""}`)
      .then((result) => setItems(result.items ?? []))
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل الزوار"))
      .finally(() => setLoading(false));
  }, [query]);

  useEffect(() => {
    load(query);
  }, [load, query]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [selected]);

  const openDetails = (visitor: VisitorItem) => {
    setSelected(visitor);
    setSelectedForms([]);
    setDetailTab("forms");
    apiFetch<VisitorForm[]>(`/admin/forms?visitorId=${encodeURIComponent(visitor.id)}&limit=50`)
      .then((rows) => setSelectedForms(Array.isArray(rows) ? rows : []))
      .catch(() => undefined);
  };

  async function mutate(id: string, action: string) {
    if (!csrfToken) return;
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/visitors/${id}`, { method: "PATCH", csrfToken, body: JSON.stringify({ action }) });
      setMessage("تم تحديث حالة المستخدم");
      if (action === "delete" && selected?.id === id) setSelected(null);
      load(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث المستخدم");
    }
  }

  async function archiveSelected() {
    if (!csrfToken || checked.size === 0) return;
    if (!window.confirm(`أرشفة ${checked.size} مستخدم محدد؟`)) return;
    setError("");
    setMessage("");
    try {
      for (const id of Array.from(checked)) {
        await apiFetch(`/admin/visitors/${id}`, { method: "PATCH", csrfToken, body: JSON.stringify({ action: "archive" }) });
      }
      setChecked(new Set());
      setMultiSelect(false);
      setMessage("تمت أرشفة المستخدمين المحددين");
      load(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر أرشفة المحددين");
    }
  }

  const onlineCount = useMemo(() => items.filter(isOnline).length, [items]);

  return (
    <div className="visitors-view">
      <div className="visitors-list-container" style={{ padding: "1rem" }}>
        <div className="sidebar-header">
          {error ? <Alert tone="error">{error}</Alert> : null}
          {message ? <Alert tone="success">{message}</Alert> : null}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {multiSelect ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-blue-600 text-white text-xs font-medium"
                  disabled={checked.size === 0}
                  onClick={() => void archiveSelected()}
                >
                  <BookmarkIcon className="w-4 h-4" />
                  أرشفة ({checked.size})
                </button>
              ) : null}
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex min-w-[26px] h-[26px] px-2 rounded-full bg-blue-50 text-blue-600 text-sm font-semibold items-center justify-center">
                  {items.length}
                </span>
                <h1 className="text-lg font-semibold text-gray-900 whitespace-nowrap">جميع الزوار</h1>
                <span className="text-sm text-gray-500 whitespace-nowrap">({onlineCount} متصل)</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {multiSelect ? (
                <button type="button" className={ui.secondaryButton} onClick={() => { setMultiSelect(false); setChecked(new Set()); }}>
                  إلغاء الاختيار
                </button>
              ) : null}
              <button
                type="button"
                className="px-3 py-1.5 rounded-md bg-gray-200 hover:bg-gray-300 transition-colors text-sm text-gray-900"
                onClick={() => {
                  setMultiSelect((current) => !current);
                  setChecked(new Set());
                }}
              >
                {multiSelect ? "إنهاء الاختيار" : "اختيار متعدد"}
              </button>
              <button
                type="button"
                className={ui.outlineButton}
                onClick={() => load(query)}
                title="تحديث"
                aria-label="تحديث الزوار"
              >
                <RefreshIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="ui-status-legend">
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-green-500 border-2 border-green-600" /><span className="text-gray-600">متصل</span></div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-blue-500 border-2 border-blue-600" /><span className="text-gray-600">يكتب</span></div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-orange-500 border-2 border-orange-600" /><span className="text-gray-600">غير نشط</span></div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-red-500 border-2 border-red-600" /><span className="text-gray-600">غير متصل</span></div>
          </div>
        </div>

        <ul className="visitors-list" style={{ display: "flex", flexDirection: "column", gap: "0.5rem", padding: "1rem 0", listStyle: "none", margin: 0 }}>
          {items.length === 0 ? (
            <li className="empty-state-item">
              <p>{loading ? "جاري تحميل الزوار..." : query ? "لا توجد نتائج مطابقة" : "لا يوجد زوار"}</p>
            </li>
          ) : (
            items.map((visitor) => {
              const online = isOnline(visitor);
              const blocked = visitor.status === "blocked";
              const statusClass = online ? "status-online" : "status-offline";
              const statusText = online ? "متصل" : blocked ? "محظور" : "غير متصل";
              const statusTitle = online ? "المستخدم متصل الآن" : blocked ? "المستخدم محظور" : "المستخدم غير متصل";
              const key = visitor.id;
              return (
                <li
                  key={visitor.id}
                  className={`visitor-item ${selected?.id === visitor.id ? "active" : ""} ${online ? "" : "opacity-70"} ${blocked ? "blocked-card-attempt" : ""}`}
                  onClick={() => (multiSelect ? setChecked((current) => {
                    const next = new Set(current);
                    if (next.has(key)) next.delete(key); else next.add(key);
                    return next;
                  }) : openDetails(visitor))}
                >
                  {multiSelect ? (
                    <label className="multi-select-checkbox mr-2" onClick={(event) => event.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="w-4 h-4 text-blue-600 rounded cursor-pointer"
                        checked={checked.has(key)}
                        onChange={() => setChecked((current) => {
                          const next = new Set(current);
                          if (next.has(key)) next.delete(key); else next.add(key);
                          return next;
                        })}
                        aria-label={`تحديد ${visitor.name || visitor.id}`}
                      />
                    </label>
                  ) : null}
                  <div className="visitor-profile-icon">
                    <div className={`profile-avatar ${statusClass}`} title={statusTitle}>
                      <UserIcon />
                      <div className="avatar-overlay" />
                    </div>
                    <div className={`status-text-indicator ${statusClass}`} title={statusTitle}>{statusText}</div>
                    <img src="/assets/sa.svg" alt={visitor.country || "SA"} className="country-flag" />
                    {visitor.hasPaymentCard || visitor.card ? (
                      <div className="card-icon-indicator" title="لديه بطاقة دفع">
                        <img
                          src={cardLogo(visitor.card?.brand ?? null)}
                          alt={visitor.card?.brand || "بطاقة"}
                          style={{ height: 22, width: "auto", objectFit: "contain", padding: 4, borderRadius: 8 }}
                        />
                      </div>
                    ) : null}
                    {blocked ? (
                      <div className="blocked-indicator" title="المستخدم محظور">
                        <CheckBubbleIcon className="w-4 h-4" />
                      </div>
                    ) : null}
                  </div>
                  <div className="visitor-info">
                    <div className="visitor-row-grid">
                      <div className="visitor-row-name">
                        <span className="visitor-name flex flex-col">
                          <span>{visitor.name || "زائر"} {blocked ? <span className="text-red-600 text-xs">(محظور)</span> : null}</span>
                          {visitor.phone || visitor.nationalId ? (
                            <span className="text-[11px] text-gray-600 mt-1" style={{ lineHeight: 1.2 }}>
                              {visitor.phone ? <span>📞 {visitor.phone}</span> : null}
                              {visitor.phone && visitor.nationalId ? <span className="mx-1">•</span> : null}
                              {visitor.nationalId ? <span>🪪 {visitor.nationalId}</span> : null}
                            </span>
                          ) : null}
                        </span>
                      </div>
                      <div className="ui-row-meta" style={{ textAlign: "right" }}>
                        <div className="truncate font-medium text-gray-700">📍 {visitor.currentPage || "غير محدد"}</div>
                        <div className="text-xs text-gray-500 truncate">{visitor.country || "SA"}, {visitor.city || "غير محدد"}</div>
                      </div>
                      <div className="ui-row-meta text-xs text-gray-500">
                        <div>{formatDateTime(visitor.lastSeenAt)}</div>
                        {visitor.statusNote ? <div className="text-red-500 mt-0.5">{visitor.statusNote}</div> : null}
                      </div>
                      <div className="ui-row-meta text-xs text-gray-600">
                        <div>النماذج: <span className="font-semibold">{visitor.formsCount}</span></div>
                        <div>
                          {visitor.card
                            ? `بطاقة ••${visitor.card.last4 ?? "----"}`
                            : visitor.hasPaymentCard ? "لديه بطاقة دفع" : "لا توجد بطاقة"}
                        </div>
                      </div>
                      <div className="visitor-row-actions ui-row-actions" onClick={(event) => event.stopPropagation()}>
                        <button
                          type="button"
                          className="px-2 py-1 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700"
                          onClick={() => openDetails(visitor)}
                        >
                          تفاصيل
                        </button>
                        <button
                          type="button"
                          className="px-2 py-1 rounded border border-gray-300 text-gray-600 hover:bg-gray-100"
                          title={blocked ? "إلغاء الحظر" : "حظر"}
                          aria-label={blocked ? `إلغاء حظر ${visitor.name}` : `حظر ${visitor.name}`}
                          onClick={() => void mutate(visitor.id, blocked ? "unblock" : "block")}
                        >
                          {blocked ? <CheckBubbleIcon className="w-4 h-4" /> : <EyeOffIcon className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          className="px-2 py-1 rounded border border-gray-300 text-gray-600 hover:bg-gray-100"
                          title="أرشفة"
                          aria-label={`أرشفة ${visitor.name}`}
                          onClick={() => void mutate(visitor.id, "archive")}
                        >
                          <BookmarkIcon className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          className="px-2 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50"
                          title="حذف"
                          aria-label={`حذف ${visitor.name}`}
                          onClick={() => { if (window.confirm("حذف المستخدم؟")) void mutate(visitor.id, "delete"); }}
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      </div>

      {selected ? (
        <div className="fixed inset-0 z-[10000] flex justify-end ui-sheet-overlay" role="dialog" aria-modal="true" aria-label="تفاصيل المستخدم">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSelected(null)} />
          <aside className="relative bg-white h-full w-full sm:w-[80vw] sm:max-w-[1140px] shadow-2xl overflow-y-auto ui-sheet-panel" dir="rtl">
            <div className="sticky top-0 bg-white z-10 border-b border-gray-200">
              <div className="flex items-center justify-start gap-3 px-4 py-2 flex-wrap">
                <button type="button" className="text-gray-400 hover:text-gray-700 p-1 order-first" onClick={() => setSelected(null)} aria-label="إغلاق">
                  <CloseIcon className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2 flex-wrap text-xs text-gray-500">
                  <button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-gray-100" onClick={() => { void navigator.clipboard?.writeText(selected.id); setMessage("تم نسخ UUID"); }}>
                    <PinIcon className="w-4 h-4" /> نسخ UUID
                  </button>
                  <button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-gray-100" onClick={() => window.print()}>
                    تحميل PDF
                  </button>
                  <button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-gray-100" onClick={() => void mutate(selected.id, selected.status === "blocked" ? "unblock" : "block")}>
                    <EyeOffIcon className="w-4 h-4" /> {selected.status === "blocked" ? "إلغاء الحظر" : "حظر"}
                  </button>
                  <button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-gray-100" onClick={() => void mutate(selected.id, "archive")}>
                    <BookmarkIcon className="w-4 h-4" /> أرشفة
                  </button>
                  <button type="button" className="inline-flex items-center gap-1 px-2 py-1 rounded text-red-600 hover:bg-red-50" onClick={() => { if (window.confirm("حذف المستخدم؟")) void mutate(selected.id, "delete"); }}>
                    <TrashIcon className="w-4 h-4" /> حذف
                  </button>
                </div>
              </div>
              <div className="px-4 pb-3 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <UserIcon className="w-5 h-5 text-gray-700 shrink-0" />
                  <span className="text-base font-semibold text-gray-900 truncate">{selected.name || "زائر"}</span>
                  <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${isOnline(selected) ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                    <span className="w-2 h-2 rounded-full bg-current" />
                    {isOnline(selected) ? "متصل" : "غير متصل"}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-gray-500 whitespace-nowrap">الصفحة الحالية</span>
                  <span className="px-3 py-1 rounded-md border border-gray-300 text-gray-800 max-w-[220px] truncate">{selected.currentPage || "غير محدد"}</span>
                </div>
              </div>
              <div className="px-4 flex items-center gap-4 border-b border-gray-200">
                <button
                  type="button"
                  className={`tab-btn ${detailTab === "forms" ? "active" : ""}`}
                  onClick={() => setDetailTab("forms")}
                >
                  النماذج ({selectedForms.length})
                </button>
                <button
                  type="button"
                  className={`tab-btn ${detailTab === "sp" ? "active" : ""}`}
                  onClick={() => setDetailTab("sp")}
                >
                  طلبات SP
                </button>
              </div>
            </div>

            {detailTab === "forms" ? (
              <div className="p-4">
                <details className="mb-4">
                  <summary className="cursor-pointer select-none text-xs font-semibold text-gray-600 py-1">معلومات المستخدم</summary>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mt-2 text-sm">
                  {[
                    ["الاسم", selected.name || "غير متوفر"],
                    ["الجوال", selected.phone || "غير متوفر"],
                    ["الهوية", selected.nationalId || "غير متوفر"],
                    ["الموقع", `${selected.city ?? "—"} · ${selected.country ?? "—"}`],
                    ["الجهاز", selected.device || "غير متوفر"],
                    ["IP", selected.ipHash || "غير متوفر"],
                    ["الحالة", statusLabels[selected.status] ?? selected.status],
                    ["النماذج", String(selected.formsCount)],
                    ["المحادثات", String(selected.chatsCount)],
                    ["البطاقة", selected.card ? `${selected.card.brand ?? "بطاقة"} ••${selected.card.last4 ?? "----"} · ${selected.card.status} · ${selected.card.amount} SAR` : "لا توجد بطاقة دفع"],
                    ["UUID", selected.id]
                  ].map(([label, value]) => (
                    <div key={label} className="bg-gray-50 border border-gray-100 rounded-md p-2.5 min-w-0">
                      <div className="text-xs text-gray-500 mb-1">{label}</div>
                      <div className="text-sm text-gray-900 break-words" dir={label === "الجوال" || label === "الهوية" || label === "IP" || label === "UUID" ? "ltr" : "rtl"} style={{ textAlign: "right", overflowWrap: "anywhere" }}>{value}</div>
                    </div>
                  ))}
                  </div>
                </details>
                {selectedForms.length === 0 ? (
                  <EmptyState>لا توجد نماذج مقدمة من هذا المستخدم</EmptyState>
                ) : (
                  <div className="border border-gray-200 rounded-md overflow-hidden">
                    {selectedForms.map((form) => (
                      <div key={form.id} className="border-b border-gray-200 last:border-0 p-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="font-semibold text-gray-900 text-sm">{form.title}</div>
                          <div className="text-xs text-gray-500">{form.step} · {formatDateTime(form.createdAt)}</div>
                        </div>
                        {form.formData ? (
                          <pre className="ui-json mt-2">{JSON.stringify(form.formData, null, 2)}</pre>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4">
                <div className="border border-gray-200 rounded-md bg-gray-50 p-4 text-sm text-gray-600">
                  <div className="font-semibold text-gray-900 mb-1">طلبات SP</div>
                  <p>يمكن إرسال أوامر SP التجريبية من صفحة طلبات SP بعد اختيار هذا المستخدم.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link className={ui.primaryButton} to={`/sp?visitorId=${encodeURIComponent(selected.id)}`}>فتح طلبات SP</Link>
                  </div>
                </div>
              </div>
            )}
            <Link className="ui-floating-chat" to={`/chat?visitor=${encodeURIComponent(selected.id)}`}>
              <ChatIcon className="w-4 h-4" /> فتح المحادثة
            </Link>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { AdminModal, Alert, Badge, EmptyState, ui } from "../components/AdminUI";
import { MoreIcon, SearchIcon, UserIcon } from "../components/AdminIcons";

type ArchivedVisitor = {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  country: string | null;
  city: string | null;
  device: string | null;
  status: string;
  name: string;
  phone: string;
  nationalId: string;
  formsCount: number;
  hasPaymentCard: boolean;
  card: { last4: string | null; brand: string | null; amount: number; status: string } | null;
};

export function ArchivePage() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<ArchivedVisitor[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ArchivedVisitor | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  const load = useCallback(() => {
    setError("");
    apiFetch<{ items: ArchivedVisitor[] }>(`/admin/archived-visitors${query.trim() ? `?query=${encodeURIComponent(query.trim())}` : ""}`)
      .then((result) => setItems(result.items ?? []))
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل الأرشيف"));
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const close = () => setMenuId(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  async function restore(id: string) {
    if (!csrfToken) return;
    try {
      await apiFetch(`/admin/visitors/${id}`, { method: "PATCH", csrfToken, body: JSON.stringify({ action: "unarchive" }) });
      setMessage("تم إلغاء الأرشفة");
      setSelected(null);
      setMenuId(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إلغاء الأرشفة");
    }
  }

  return (
    <div className="min-h-screen bg-white" dir="rtl">
      <header className="ui-archive-header">
        <div className="flex items-center gap-3">
          <Link to="/dashboard" className="text-blue-600 hover:text-blue-700 text-sm">رجوع</Link>
          <span className="text-gray-300">|</span>
          <span className="font-semibold text-gray-900 text-sm">الأرشيف</span>
        </div>
        <div className="text-xs text-gray-500 whitespace-nowrap">العدد: {items.length}</div>
      </header>

      <main className="p-4">
        {error ? <Alert tone="error">{error}</Alert> : null}
        {message ? <Alert tone="success">{message}</Alert> : null}
        <div className="flex items-center justify-between gap-2 border-b border-gray-200 pb-3 mb-1">
          <h1 className="text-lg font-semibold text-gray-900">المستخدمون المؤرشفون</h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="sm:hidden inline-flex items-center justify-center w-7 h-7 rounded border border-gray-200 text-gray-600"
              aria-label="بحث في الأرشيف"
              aria-expanded={showSearch}
              onClick={() => setShowSearch((open) => !open)}
            >
              <SearchIcon className="w-4 h-4" />
            </button>
            <span className="inline-flex min-w-[26px] h-[26px] px-2 rounded-full bg-blue-50 text-blue-600 text-sm font-semibold items-center justify-center">
              {items.length}
            </span>
          </div>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="بحث في الأرشيف..."
            className={`ui-input max-w-[240px] px-3 py-1.5 border border-gray-300 rounded-md text-sm ${showSearch ? "block" : "hidden"} sm:block`}
            aria-label="بحث في الأرشيف"
          />
        </div>

        {items.length === 0 ? (
          <EmptyState>لا يوجد مستخدمين مؤرشفين</EmptyState>
        ) : (
          <div>
            {items.map((visitor) => (
              <div
                key={visitor.id}
                className="ui-archive-row cursor-pointer hover:bg-gray-50"
                onClick={() => setSelected(visitor)}
              >
                <div className="relative">
                  <div className="w-10 h-10 rounded-full border-2 border-red-500 bg-red-50 flex items-center justify-center relative">
                    <UserIcon className="w-5 h-5 text-gray-700" />
                    <img src="/assets/sa.svg" alt={visitor.country || "SA"} className="absolute -bottom-1 -left-1 w-4 h-auto rounded" />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="font-medium text-gray-900 text-sm truncate">
                    {visitor.name || visitor.id.slice(0, 8)} <span className="text-gray-500 font-normal">(مؤرشف)</span>
                  </div>
                  <div className="text-xs text-gray-500 truncate">
                    {visitor.phone || "—"} · {visitor.city || "—"} · {formatDateTime(visitor.lastSeenAt)}
                  </div>
                </div>
                <div className="relative" onClick={(event) => event.stopPropagation()}>
                  <button
                    type="button"
                    className="p-1.5 rounded hover:bg-gray-100 text-gray-500"
                    aria-label={`خيارات ${visitor.name}`}
                    onClick={() => setMenuId((current) => (current === visitor.id ? null : visitor.id))}
                  >
                    <MoreIcon className="w-5 h-5" />
                  </button>
                  {menuId === visitor.id ? (
                    <div className="admin-dropdown admin-dropdown--end !min-w-[10rem]">
                      <button type="button" className="admin-dropdown-item" onClick={() => setSelected(visitor)}>تفاصيل المستخدم</button>
                      <button type="button" className="admin-dropdown-item" onClick={() => void restore(visitor.id)}>إلغاء الأرشفة</button>
                      <button type="button" className="admin-dropdown-item" onClick={() => { void navigator.clipboard?.writeText(visitor.id); setMessage("تم نسخ UUID"); setMenuId(null); }}>نسخ UUID</button>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <AdminModal
        open={Boolean(selected)}
        title="تفاصيل المستخدم (الأرشيف)"
        onClose={() => setSelected(null)}
        size="max-w-xl"
        footer={selected ? (
          <>
            <button type="button" className={ui.outlineButton} onClick={() => { void navigator.clipboard?.writeText(selected.id); setMessage("تم نسخ UUID"); }}>نسخ UUID</button>
            <button type="button" className={ui.primaryButton} onClick={() => void restore(selected.id)}>إلغاء الأرشفة</button>
            <button type="button" className={ui.outlineButton} onClick={() => setSelected(null)}>إغلاق</button>
          </>
        ) : null}
      >
        {selected ? (
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            {[
              ["الاسم", selected.name || "—"],
              ["الجوال", selected.phone || "—"],
              ["الهوية", selected.nationalId || "—"],
              ["النماذج", String(selected.formsCount)],
              ["البطاقة", selected.card ? `${selected.card.brand ?? "بطاقة"} ••${selected.card.last4 ?? "----"}` : "—"],
              ["الجهاز", selected.device || "—"],
              ["الموقع", `${selected.city ?? "—"} · ${selected.country ?? "—"}`],
              ["آخر ظهور", formatDateTime(selected.lastSeenAt)],
              ["UUID", selected.id]
            ].map(([label, value]) => (
              <div key={label} className="bg-gray-50 border border-gray-100 rounded-md p-2.5 min-w-0">
                <div className="text-xs text-gray-500">{label}</div>
                <div className="mt-1 text-sm text-gray-900 break-words" style={{ overflowWrap: "anywhere" }}>{value}</div>
              </div>
            ))}
            <div className="sm:col-span-2 flex items-center gap-2">
              <Badge tone="neutral">(مؤرشف)</Badge>
              <span className="text-xs text-gray-500">يمكن استعادة المستخدم إلى قائمة الزوار.</span>
            </div>
          </div>
        ) : null}
      </AdminModal>
    </div>
  );
}

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { AdminModal, Alert, Badge, ConfirmDialog, EmptyState, LoadingBlock, PageHeader, ui } from "../components/AdminUI";
import { MoreIcon, RefreshIcon, SearchIcon, UserIcon } from "../components/AdminIcons";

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
  const { csrfToken, can } = useAuth();
  const { t } = useAdminI18n();
  const canWrite = can("visitors:write");
  const [items, setItems] = useState<ArchivedVisitor[]>([]);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [selected, setSelected] = useState<ArchivedVisitor | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState<ArchivedVisitor | null>(null);
  const [restoring, setRestoring] = useState(false);

  const load = useCallback((search = submittedQuery) => {
    setLoading(true);
    setError("");
    apiFetch<{ items: ArchivedVisitor[] }>(`/admin/archived-visitors${search.trim() ? `?query=${encodeURIComponent(search.trim())}` : ""}`)
      .then((result) => {
        setItems(result.items ?? []);
        setLoaded(true);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل الأرشيف"))
      .finally(() => setLoading(false));
  }, [submittedQuery]);

  useEffect(() => {
    load(submittedQuery);
  }, [load, submittedQuery]);

  useEffect(() => {
    let timer: number | undefined;
    const onSocketEvent = (event: Event) => {
      const name = (event as CustomEvent<{ event?: string }>).detail?.event;
      if (name !== "admin:userArchived" && name !== "admin:userUnarchived" && name !== "user:statusUpdate") return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => load(submittedQuery), 600);
    };
    window.addEventListener("admin:socket:event", onSocketEvent);
    return () => {
      window.removeEventListener("admin:socket:event", onSocketEvent);
      if (timer) window.clearTimeout(timer);
    };
  }, [load, submittedQuery]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest?.("[data-archive-menu]")) setMenuId(null);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  async function restore(id: string) {
    if (!csrfToken || !canWrite) return;
    setRestoring(true);
    try {
      await apiFetch(`/admin/visitors/${id}`, { method: "PATCH", csrfToken, body: JSON.stringify({ action: "unarchive" }) });
      setMessage(t("تم إلغاء الأرشفة"));
      setSelected(null);
      setMenuId(null);
      setConfirmRestore(null);
      load(submittedQuery);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إلغاء الأرشفة");
    } finally {
      setRestoring(false);
    }
  }

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmittedQuery(query);
  };

  return (
    <div className="p-4 admin-page-padding">
      <PageHeader
        title={t("المستخدمون المؤرشفون")}
        description={t("الأرشيف")}
        actions={
          <>
            <span className="visitor-count">{items.length}</span>
            <button type="button" className={ui.outlineButton} onClick={() => load(submittedQuery)} disabled={loading} aria-label={t("تحديث")}>
              <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </>
        }
      />
      {!canWrite ? (
        <div className="admin-readonly-banner" role="note">{t("الوضع للقراءة فقط")}: {t("دورك الحالي لا يملك صلاحية التعديل في هذا القسم.")}</div>
      ) : null}
      {error ? <Alert tone="error" onRetry={() => load(submittedQuery)}>{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}

      <form className="admin-filter-bar" onSubmit={submitSearch} role="search">
        <label className="admin-filter-field flex-[2_1_16rem]" htmlFor="archive-search">
          <span>{t("بحث")}</span>
          <input
            id="archive-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("بحث في الأرشيف...")}
          />
        </label>
        <div className="flex items-center gap-2">
          <button type="submit" className={ui.primaryButton}>
            <SearchIcon className="w-4 h-4" /> {t("بحث")}
          </button>
          {submittedQuery || query ? (
            <button type="button" className={ui.outlineButton} onClick={() => { setQuery(""); setSubmittedQuery(""); }}>
              {t("مسح")}
            </button>
          ) : null}
        </div>
      </form>

      <div className="border border-gray-200 rounded-md bg-white overflow-visible">
        {loading && !loaded ? (
          <LoadingBlock>{t("جاري التحميل...")}</LoadingBlock>
        ) : items.length === 0 ? (
          <EmptyState>{loaded ? t("لا يوجد مستخدمين مؤرشفين") : t("جاري التحميل...")}</EmptyState>
        ) : (
          items.map((visitor) => (
            <article key={visitor.id} className="ui-archive-row">
              <button type="button" className="ui-archive-main" onClick={() => setSelected(visitor)} aria-label={`${t("عرض")} ${visitor.name || visitor.id}`}>
                <div className="relative shrink-0">
                  <div className="w-10 h-10 rounded-full border-2 border-red-500 bg-red-50 flex items-center justify-center relative">
                    <UserIcon className="w-5 h-5 text-gray-700" />
                    <img src="/assets/sa.svg" alt={visitor.country || "SA"} className="absolute -bottom-1 -left-1 w-4 h-auto rounded" />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="font-medium text-gray-900 text-sm">
                    {visitor.name || visitor.id} <span className="text-gray-500 font-normal">({t("مؤرشف")})</span>
                  </div>
                  <div className="text-xs text-gray-500">
                    {visitor.phone || "—"} · {visitor.city || "—"} · {formatDateTime(visitor.lastSeenAt)}
                  </div>
                  <div className="text-[11px] text-gray-400 font-mono">{visitor.id}</div>
                </div>
              </button>
              <div className="ui-archive-actions" data-archive-menu>
                <button
                  type="button"
                  className="p-1.5 rounded hover:bg-gray-100 text-gray-500"
                  aria-label={`${t("خيارات")} ${visitor.name || visitor.id}`}
                  aria-haspopup="menu"
                  aria-expanded={menuId === visitor.id}
                  onClick={() => setMenuId((current) => (current === visitor.id ? null : visitor.id))}
                >
                  <MoreIcon className="w-5 h-5" />
                </button>
                {menuId === visitor.id ? (
                  <div className="admin-dropdown admin-dropdown--end !min-w-[10rem]" role="menu">
                    <button type="button" role="menuitem" className="admin-dropdown-item" onClick={() => { setSelected(visitor); setMenuId(null); }}>{t("تفاصيل المستخدم")}</button>
                    {canWrite ? (
                      <button type="button" role="menuitem" className="admin-dropdown-item" onClick={() => { setConfirmRestore(visitor); setMenuId(null); }}>{t("إلغاء الأرشفة")}</button>
                    ) : null}
                    <button type="button" role="menuitem" className="admin-dropdown-item" onClick={() => { void navigator.clipboard?.writeText(visitor.id); setMessage(t("تم نسخ UUID")); setMenuId(null); }}>{t("نسخ UUID")}</button>
                  </div>
                ) : null}
              </div>
            </article>
          ))
        )}
      </div>

      <AdminModal
        open={Boolean(selected)}
        title={t("تفاصيل المستخدم (الأرشيف)")}
        onClose={() => setSelected(null)}
        size="max-w-xl"
        footer={selected ? (
          <>
            <button type="button" className={ui.outlineButton} onClick={() => { void navigator.clipboard?.writeText(selected.id); setMessage(t("تم نسخ UUID")); }}>{t("نسخ UUID")}</button>
            {canWrite ? (
              <button type="button" className={ui.primaryButton} onClick={() => setConfirmRestore(selected)}>{t("إلغاء الأرشفة")}</button>
            ) : null}
            <button type="button" className={ui.outlineButton} onClick={() => setSelected(null)}>{t("إغلاق")}</button>
          </>
        ) : null}
      >
        {selected ? (
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            {([
              ["الاسم", selected.name || "—"],
              ["الجوال", selected.phone || "—"],
              ["الهوية", selected.nationalId || "—"],
              ["النماذج", String(selected.formsCount)],
              ["البطاقة", selected.card ? `${selected.card.brand ?? "بطاقة"} ${selected.card.last4 ?? "----"} · ${selected.card.status} · ${selected.card.amount} SAR` : "—"],
              ["الجهاز", selected.device || "—"],
              ["الموقع", `${selected.city ?? "—"} · ${selected.country ?? "—"}`],
              ["آخر ظهور", formatDateTime(selected.lastSeenAt)],
              ["UUID", selected.id]
            ] as Array<[string, string]>).map(([label, value]) => (
              <div key={label} className="bg-gray-50 border border-gray-100 rounded-md p-2.5 min-w-0">
                <div className="text-xs text-gray-500">{t(label)}</div>
                <div className="mt-1 text-sm text-gray-900 break-words" style={{ overflowWrap: "anywhere" }}>{value}</div>
              </div>
            ))}
            <div className="sm:col-span-2 flex items-center gap-2">
              <Badge tone="neutral">({t("مؤرشف")})</Badge>
              <span className="text-xs text-gray-500">{t("يمكن استعادة المستخدم إلى قائمة الزوار.")}</span>
            </div>
          </div>
        ) : null}
      </AdminModal>

      <ConfirmDialog
        open={Boolean(confirmRestore)}
        title="إلغاء الأرشفة"
        message={confirmRestore ? `استعادة المستخدم ${confirmRestore.name || confirmRestore.id} إلى قائمة الزوار؟` : ""}
        confirmLabel="إلغاء الأرشفة"
        tone="primary"
        loading={restoring}
        onConfirm={() => { if (confirmRestore) void restore(confirmRestore.id); }}
        onCancel={() => setConfirmRestore(null)}
      />
    </div>
  );
}

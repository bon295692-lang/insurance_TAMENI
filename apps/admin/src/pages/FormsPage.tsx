import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { AdminModal, Alert, Badge, EmptyState, ui } from "../components/AdminUI";
import { RefreshIcon, UserIcon } from "../components/AdminIcons";
import { FormDataCard } from "../components/FormDataCard";
import { getFormDisplayTitle, getFormTypeLabel, searchableFormText, type AdminFormRecord } from "../lib/formSchemas";

type FormItem = {
  id: string;
  visitorId: string;
  formType: string;
  title: string;
  step: string;
  productType: string;
  status: string;
  createdAt: string;
  formData: unknown;
  visitor: { id: string; city: string | null; country: string | null; device: string | null; status: string };
  applications: Array<{ id: string; status: string; policyNumber: string | null }>;
  offersCount: number;
  source?: string | null;
  redactedFields?: string[] | null;
  event?: string | null;
  clientFormId?: string | null;
  clientUuid?: string | null;
  submittedAt?: string | null;
};

export function FormsPage() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("query") ?? "";
  const [items, setItems] = useState<FormItem[]>([]);
  const [activeVisitor, setActiveVisitor] = useState("");
  const [selected, setSelected] = useState<FormItem | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ limit: "200" });
    if (query.trim()) params.set("query", query.trim());
    if (activeVisitor) params.set("visitorId", activeVisitor);
    apiFetch<FormItem[]>(`/admin/forms?${params.toString()}`)
      .then((result) => setItems(Array.isArray(result) ? result : []))
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل النماذج"))
      .finally(() => setLoading(false));
  }, [query, activeVisitor]);

  useEffect(() => {
    load();
  }, [load]);

  const visitorIds = useMemo(() => Array.from(new Set(items.map((item) => item.visitorId))).slice(0, 20), [items]);
  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return items;
    return items.filter((item) => searchableFormText(item as AdminFormRecord).includes(text));
  }, [items, query]);

  return (
    <div className="p-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex min-w-[26px] h-[26px] px-2 rounded-full bg-blue-50 text-blue-600 text-sm font-semibold items-center justify-center">
            {filtered.length}
          </span>
          <h1 className="text-lg font-semibold text-gray-900">النماذج</h1>
          <span className="text-sm text-gray-500">({filtered.length} نموذج)</span>
        </div>
        <div className="flex items-center gap-2">
          {activeVisitor ? (
            <button type="button" className={ui.secondaryButton} onClick={() => setActiveVisitor("")}>إلغاء تصفية المستخدم</button>
          ) : null}
          <button type="button" className={ui.outlineButton} onClick={load} title="تحديث" aria-label="تحديث النماذج">
            <RefreshIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-gray-500">تصفية حسب المستخدم:</span>
        <button type="button" onClick={() => setActiveVisitor("")} className={`rounded-full px-3 py-1 font-semibold ${!activeVisitor ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          الكل
        </button>
        {visitorIds.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveVisitor(id)}
            className={`rounded-full px-3 py-1 font-mono ${activeVisitor === id ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
          >
            {id.length > 10 ? id.slice(-10) : id}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="border border-dashed border-gray-200 rounded-md bg-white">
          <EmptyState>{loading ? "جاري تحميل النماذج..." : "لا توجد نتائج"}</EmptyState>
        </div>
      ) : (
        <ul className="visitors-list border border-gray-200 rounded-md overflow-hidden bg-white" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {filtered.map((item) => (
            <li key={item.id} className="visitor-item" style={{ height: "auto", minHeight: 88 }} onClick={() => setSelected(item)}>
              <div className="visitor-profile-icon">
                <div className={`profile-avatar ${item.visitor.status === "active" ? "status-online" : "status-offline"}`}>
                  <UserIcon />
                </div>
              </div>
              <div className="visitor-info">
                <div className="visitor-row-grid">
                  <div className="visitor-row-name">
                    <span className="visitor-name flex flex-col">
                      <span>{getFormDisplayTitle(item as AdminFormRecord)}</span>
                      <span className="text-[11px] text-gray-500 mt-1 font-mono">ID: {item.visitorId.slice(0, 12)}</span>
                    </span>
                  </div>
                  <div className="ui-row-meta text-xs text-gray-600">
                    <div>الخطوة: <span className="font-medium text-gray-800">{item.step}</span></div>
                    <div>{item.productType === "health" ? "تأمين صحي" : item.productType === "motor" ? "تأمين سيارات" : getFormTypeLabel(item as AdminFormRecord)}</div>
                  </div>
                  <div className="ui-row-meta text-xs text-gray-600">
                    <div>{item.visitor.city || "—"} · {item.visitor.country || "SA"}</div>
                    <div className="truncate">{item.visitor.device || "جهاز غير معروف"}</div>
                  </div>
                  <div className="ui-row-meta text-xs text-gray-600">
                    <div>{formatDateTime(item.createdAt)}</div>
                    <div>العروض: <span className="font-semibold">{item.offersCount}</span></div>
                  </div>
                  <div className="ui-row-actions">
                    <Badge tone="blue">{item.status}</Badge>
                    <button
                      type="button"
                      className="px-2 py-1 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700"
                      onClick={(event) => { event.stopPropagation(); setSelected(item); }}
                    >
                      عرض
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AdminModal
        open={Boolean(selected)}
        title={selected ? getFormDisplayTitle(selected as AdminFormRecord) : "تفاصيل النموذج"}
        onClose={() => setSelected(null)}
        size="max-w-3xl"
        footer={selected ? (
          <>
            <button type="button" className={ui.outlineButton} onClick={() => window.print()}>تحميل نماذج المستخدم PDF</button>
            <button type="button" className={ui.primaryButton} onClick={() => setSelected(null)}>إغلاق</button>
          </>
        ) : null}
      >
        {selected ? (
          <>
            <div className="text-xs text-gray-500 mb-3">
              {formatDateTime(selected.createdAt)} · {selected.visitor.city || "—"} · {selected.visitor.device || "—"}
            </div>
            <FormDataCard record={selected as AdminFormRecord} />
          </>
        ) : null}
      </AdminModal>
    </div>
  );
}

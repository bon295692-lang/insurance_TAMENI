import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";
import { apiFetch } from "../lib/api";
import { cacheChatPremadeMessages, readChatPremadeMessages } from "../lib/adminStorage";
import { formatDateTime } from "../lib/format";
import { Alert, ConfirmDialog, EmptyState, LoadingBlock, PageHeader, ui } from "../components/AdminUI";
import { RefreshIcon } from "../components/AdminIcons";

type ChatMessage = { id: string; senderType: string; body: string; createdAt: string };
type ChatThread = {
  id: string;
  visitorId: string;
  status: string;
  createdAt?: string;
  updatedAt: string;
  visitor: { id?: string; city?: string | null; country?: string | null; status?: string; device?: string | null };
  messages: ChatMessage[];
  assignedAdmin?: { id: string; username: string } | null;
};
type ThreadsResponse = { items?: ChatThread[]; threads?: ChatThread[] };

const DEFAULT_QUICK_REPLIES = [
  "مرحباً بك، كيف يمكنني مساعدتك؟",
  "تم استلام طلبك وسيتم الرد عليك قريباً.",
  "يرجى تزويدنا برقم المرجع الخاص بك.",
  "شكراً لتواصلك معنا."
];

export function ChatPage() {
  const { csrfToken, can } = useAuth();
  const { t } = useAdminI18n();
  const canWrite = can("chat:write");
  const canReadQuickReplies = can("settings:read");
  const [searchParams, setSearchParams] = useSearchParams();
  const initialThread = searchParams.get("thread") ?? "";
  const visitorParam = searchParams.get("visitor") ?? "";
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeId, setActiveId] = useState(initialThread);
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [quickReplies, setQuickReplies] = useState<string[]>(() => {
    const cached = readChatPremadeMessages();
    return cached.length > 0 ? cached : DEFAULT_QUICK_REPLIES;
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [sending, setSending] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    apiFetch<ThreadsResponse>("/admin/chat/threads")
      .then((result) => {
        const rows = result.items ?? result.threads ?? [];
        setThreads(rows);
        setLoaded(true);
        if (visitorParam && !activeId) {
          const match = rows.find((thread) => thread.visitorId === visitorParam);
          if (match) setActiveId(match.id);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل المحادثات"))
      .finally(() => setLoading(false));
  }, [visitorParam, activeId]);

  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let timer: number | undefined;
    const onSocketEvent = (event: Event) => {
      const name = (event as CustomEvent<{ event?: string }>).detail?.event;
      if (name !== "chat:message" && name !== "chat:history") return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => load(), 400);
    };
    window.addEventListener("admin:socket:event", onSocketEvent);
    return () => {
      window.removeEventListener("admin:socket:event", onSocketEvent);
      if (timer) window.clearTimeout(timer);
    };
  }, [load]);

  useEffect(() => {
    if (!canReadQuickReplies) {
      const cached = readChatPremadeMessages();
      setQuickReplies(cached.length > 0 ? cached : DEFAULT_QUICK_REPLIES);
      return;
    }
    let active = true;
    apiFetch<{ value: unknown }>("/admin/settings/quickReplies")
      .then((result) => {
        if (!active) return;
        if (Array.isArray(result.value) && result.value.length > 0) {
          const next = result.value.map(String);
          setQuickReplies(next);
          cacheChatPremadeMessages(next);
        }
      })
      .catch(() => {
        if (active) {
          const cached = readChatPremadeMessages();
          setQuickReplies(cached.length > 0 ? cached : DEFAULT_QUICK_REPLIES);
        }
      });
    return () => {
      active = false;
    };
  }, [canReadQuickReplies]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ block: "end" });
  }, [activeId, threads]);

  const active = useMemo(() => threads.find((thread) => thread.id === activeId) ?? null, [threads, activeId]);

  const selectThread = (id: string) => {
    setActiveId(id);
    setMessage("");
    const next = new URLSearchParams(searchParams);
    next.set("thread", id);
    setSearchParams(next, { replace: true });
  };

  const filteredThreads = useMemo(() => {
    const textQuery = query.trim().toLowerCase();
    return threads.filter((thread) => {
      if (statusFilter !== "all" && thread.status !== statusFilter) return false;
      if (!textQuery) return true;
      const last = thread.messages[thread.messages.length - 1];
      return `${thread.visitorId} ${thread.visitor?.city ?? ""} ${thread.visitor?.country ?? ""} ${last?.body ?? ""}`.toLowerCase().includes(textQuery);
    });
  }, [threads, query, statusFilter]);

  async function send() {
    const body = text.trim();
    if (!body || !active || !csrfToken || !canWrite) return;
    setError("");
    setMessage("");
    setSending(true);
    try {
      await apiFetch(`/admin/chat/threads/${active.id}/messages`, {
        method: "POST",
        csrfToken,
        body: JSON.stringify({ body })
      });
      setText("");
      setMessage(t("تم إرسال الرسالة"));
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إرسال الرسالة");
    } finally {
      setSending(false);
    }
  }

  async function updateThread(action: string) {
    if (!active || !csrfToken || !canWrite) return;
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/chat/threads/${active.id}`, { method: "PATCH", csrfToken, body: JSON.stringify({ action }) });
      setMessage(t("تم تحديث المحادثة"));
      if (action === "delete") setActiveId("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث المحادثة");
    }
  }

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await updateThread("delete");
      setPendingDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-4 admin-page-padding">
      <PageHeader
        title={t("الدردشة")}
        description={t("محادثات الدعم الفني مع الزوار.")}
        actions={
          <button type="button" className={ui.outlineButton} onClick={load} disabled={loading}>
            <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> {loading ? t("جاري التحميل...") : t("تحديث")}
          </button>
        }
      />
      {!canWrite ? (
        <div className="admin-readonly-banner" role="note">{t("الوضع للقراءة فقط")}: {t("دورك الحالي لا يملك صلاحية التعديل في هذا القسم.")}</div>
      ) : null}
      {error ? <Alert tone="error" onRetry={load}>{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}

      <div className="grid gap-4 lg:grid-cols-[300px_1fr] items-start">
        <div className="border border-gray-200 rounded-md bg-white overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 text-sm font-semibold">{t("آخر الرسائل")}</div>
          <div className="p-2 border-b border-gray-100 grid gap-2">
            <label className="sr-only" htmlFor="chat-search">{t("بحث")}</label>
            <input
              id="chat-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={ui.input}
              placeholder={t("بحث في المحادثات...")}
            />
            <label className="sr-only" htmlFor="chat-status">{t("الحالة")}</label>
            <select id="chat-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={ui.input}>
              <option value="all">{t("الكل")}</option>
              <option value="open">{t("مفتوحة")}</option>
              <option value="closed">{t("مغلقة")}</option>
              <option value="archived">{t("مؤرشفة")}</option>
            </select>
          </div>
          <div className="max-h-[480px] overflow-y-auto divide-y divide-gray-100">
            {loading && !loaded ? (
              <LoadingBlock>{t("جاري التحميل...")}</LoadingBlock>
            ) : filteredThreads.length === 0 ? (
              <EmptyState>{t("لا توجد رسائل بعد")}</EmptyState>
            ) : (
              filteredThreads.map((thread) => {
                const last = thread.messages[thread.messages.length - 1];
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => selectThread(thread.id)}
                    aria-current={activeId === thread.id ? "true" : undefined}
                    className={`block w-full px-4 py-3 text-start text-sm transition ${activeId === thread.id ? "bg-blue-50" : "hover:bg-gray-50"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-gray-800">{thread.visitor?.city ?? t("زائر")} · {thread.visitorId}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 ${thread.status === "closed" ? "bg-gray-100 text-gray-500" : "bg-green-50 text-green-700"}`}>
                        {thread.status === "closed" ? t("مغلقة") : thread.status === "archived" ? t("مؤرشفة") : t("مفتوحة")}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-gray-500">{last?.body ?? t("لا توجد رسائل بعد")}</div>
                    <div className="mt-1 text-[10px] text-gray-400">{formatDateTime(thread.updatedAt)}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="border border-gray-200 rounded-md bg-white flex min-h-[480px] flex-col overflow-hidden">
          {active ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-gray-50 border-b border-gray-200">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-gray-900">{t("المحادثة")} {active.visitorId}</div>
                  <div className="mt-0.5 text-[11px] text-gray-500">{active.visitor?.device ?? "—"} · {active.visitor?.country ?? "—"} {active.assignedAdmin ? `· ${active.assignedAdmin.username}` : ""}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {can("visitors:read") ? (
                    <Link className={ui.outlineButton} to={`/visitors?query=${encodeURIComponent(active.visitorId)}`}>{t("تفاصيل المستخدم")}</Link>
                  ) : null}
                  {canWrite ? (
                    <>
                      <button type="button" className="rounded border border-gray-300 px-2 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-100" onClick={() => void updateThread(active.status === "closed" ? "reopen" : "close")}>
                        {active.status === "closed" ? t("فتح المحادثة") : t("غلق المحادثة")}
                      </button>
                      <button type="button" className="rounded border border-gray-300 px-2 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-100" onClick={() => void updateThread("archive")}>{t("أرشفة المحادثة")}</button>
                      <button type="button" className="rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50" onClick={() => setPendingDelete(true)}>{t("حذف المحادثة")}</button>
                    </>
                  ) : null}
                </div>
              </div>
              <div className="ui-messages flex-1 bg-gray-50 min-h-[220px] max-h-[430px]" aria-live="polite">
                {active.messages.length === 0 ? (
                  <EmptyState>{t("لا توجد رسائل بعد. ابدأ المحادثة!")}</EmptyState>
                ) : (
                  active.messages.map((item) => (
                    <div key={item.id} className={`ui-bubble ${item.senderType === "admin" ? "admin" : "client"}`}>
                      <div className="whitespace-pre-wrap break-words">{item.body}</div>
                      <small>{formatDateTime(item.createdAt)}</small>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>
              {canWrite ? (
                <div className="border-t border-gray-200 p-3">
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {quickReplies.map((reply) => (
                      <button
                        key={reply}
                        type="button"
                        className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] text-gray-600 hover:bg-gray-100"
                        onClick={() => setText((current) => (current ? `${current} ${reply}` : reply))}
                      >
                        {reply}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2 items-end">
                    <label className="sr-only" htmlFor="chat-message-input">{t("اكتب رسالتك...")}</label>
                    <textarea
                      id="chat-message-input"
                      value={text}
                      onChange={(event) => setText(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                          event.preventDefault();
                          void send();
                        }
                      }}
                      placeholder={t("اكتب رسالتك...")}
                      className={ui.input}
                      rows={2}
                    />
                    <button type="button" className={ui.primaryButton} onClick={() => void send()} disabled={!text.trim() || sending}>
                      {sending ? t("جاري الإرسال...") : t("إرسال")}
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <EmptyState>{t("اختر محادثة لعرض الرسائل")}</EmptyState>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={pendingDelete}
        title="حذف المحادثة"
        message="هل أنت متأكد من حذف المحادثة؟ لا يمكن التراجع عن هذا الإجراء."
        confirmLabel="حذف"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(false)}
      />
    </div>
  );
}

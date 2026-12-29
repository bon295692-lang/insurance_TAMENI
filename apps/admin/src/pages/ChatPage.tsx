import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { Alert, EmptyState, PageHeader, ui } from "../components/AdminUI";
import { RefreshIcon } from "../components/AdminIcons";

type ChatMessage = {
  id: string;
  senderType: string;
  senderId: string | null;
  body: string;
  createdAt: string;
};
type ChatThread = {
  id: string;
  visitorId: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  visitor: { id: string; city: string | null; country: string | null; status: string; device: string | null };
  assignedAdmin: { id: string; username: string } | null;
  messages: ChatMessage[];
};

const defaultQuickReplies = [
  "مرحباً بك، كيف يمكنني مساعدتك اليوم؟",
  "يرجى تزويدنا برمز التحقق (OTP) المرسل إلى جوالك لإتمام العملية.",
  "تم استلام بياناتك بنجاح، جاري معالجة طلبك...",
  "شكراً لصبرك، تم تأكيد طلبك بنجاح.",
  "الرجاء البقاء في الصفحة وعدم إغلاقها."
];

export function ChatPage() {
  const { csrfToken } = useAuth();
  const [searchParams] = useSearchParams();
  const threadParam = searchParams.get("thread") ?? "";
  const visitorParam = searchParams.get("visitor") ?? "";
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeId, setActiveId] = useState(threadParam);
  const [text, setText] = useState("");
  const [quickReplies, setQuickReplies] = useState<string[]>(defaultQuickReplies);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    apiFetch<{ items: ChatThread[] }>("/admin/chat/threads")
      .then((result) => {
        const rows = result.items ?? [];
        setThreads(rows);
        setActiveId((current) => {
          if (current && rows.some((thread) => thread.id === current)) return current;
          if (visitorParam) {
            const matched = rows.find((thread) => thread.visitorId === visitorParam);
            if (matched) return matched.id;
          }
          return rows[0]?.id ?? "";
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل المحادثات"))
      .finally(() => setLoading(false));
  }, [visitorParam]);

  useEffect(() => {
    load();
    apiFetch<{ value: unknown }>("/admin/settings/quickReplies")
      .then((result) => {
        if (Array.isArray(result.value)) setQuickReplies(result.value.map(String));
      })
      .catch(() => undefined);
  }, [load]);

  useEffect(() => {
    if (threadParam) setActiveId(threadParam);
  }, [threadParam]);

  const active = useMemo(() => threads.find((thread) => thread.id === activeId) ?? null, [threads, activeId]);

  async function send() {
    const body = text.trim();
    if (!body || !active || !csrfToken) return;
    setError("");
    try {
      await apiFetch(`/admin/chat/threads/${active.id}/messages`, {
        method: "POST",
        csrfToken,
        body: JSON.stringify({ body })
      });
      setText("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إرسال الرسالة");
    }
  }

  async function updateThread(action: string) {
    if (!active || !csrfToken) return;
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/chat/threads/${active.id}`, { method: "PATCH", csrfToken, body: JSON.stringify({ action }) });
      setMessage("تم تحديث المحادثة");
      if (action === "delete") setActiveId("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث المحادثة");
    }
  }

  return (
    <div className="p-4">
      <PageHeader
        title="الدردشة"
        description="محادثات الدعم الفني مع الزوار."
        actions={
          <button type="button" className={ui.outlineButton} onClick={load}>
            <RefreshIcon className="w-4 h-4" /> {loading ? "جاري التحميل..." : "تحديث"}
          </button>
        }
      />
      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}

      <div className="grid gap-4 lg:grid-cols-[300px_1fr] items-start">
        <div className="border border-gray-200 rounded-md bg-white overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 text-sm font-semibold">آخر الرسائل</div>
          <div className="max-h-[480px] overflow-y-auto divide-y divide-gray-100">
            {threads.map((thread) => {
              const last = thread.messages[thread.messages.length - 1];
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => setActiveId(thread.id)}
                  className={`block w-full px-4 py-3 text-right text-sm transition ${activeId === thread.id ? "bg-blue-50" : "hover:bg-gray-50"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-gray-800 truncate">{thread.visitor.city ?? "زائر"} · {thread.visitorId.slice(0, 6)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 ${thread.status === "closed" ? "bg-gray-100 text-gray-500" : "bg-green-50 text-green-700"}`}>
                      {thread.status === "closed" ? "مغلقة" : thread.status === "archived" ? "مؤرشفة" : "مفتوحة"}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-xs text-gray-500">{last?.body ?? "لا توجد رسائل بعد"}</div>
                  <div className="mt-1 text-[10px] text-gray-400">{formatDateTime(thread.updatedAt)}</div>
                </button>
              );
            })}
            {!loading && threads.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-gray-500">لا توجد رسائل بعد</div>
            ) : null}
          </div>
        </div>

        <div className="border border-gray-200 rounded-md bg-white flex min-h-[480px] flex-col overflow-hidden">
          {active ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-gray-50 border-b border-gray-200">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-gray-900 truncate">المحادثة {active.visitorId.slice(0, 8)}</div>
                  <div className="mt-0.5 text-[11px] text-gray-500 truncate">{active.visitor.device ?? "—"} · {active.visitor.country ?? "—"}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className="rounded border border-gray-300 px-2 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-100" onClick={() => void updateThread("close")}>غلق المحادثة</button>
                  <button type="button" className="rounded border border-gray-300 px-2 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-100" onClick={() => void updateThread("archive")}>أرشفة</button>
                  <button type="button" className="rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50" onClick={() => { if (window.confirm("حذف المحادثة؟")) void updateThread("delete"); }}>حذف المحادثة</button>
                </div>
              </div>
              <div className="ui-messages flex-1 bg-gray-50 min-h-[220px] max-h-[430px]">
                {active.messages.length === 0 ? (
                  <EmptyState>لا توجد رسائل بعد. ابدأ المحادثة!</EmptyState>
                ) : (
                  active.messages.map((item) => (
                    <div key={item.id} className={`ui-bubble ${item.senderType === "admin" ? "admin" : "client"}`}>
                      <div className="whitespace-pre-wrap break-words">{item.body}</div>
                      <small>{formatDateTime(item.createdAt)}</small>
                    </div>
                  ))
                )}
              </div>
              <div className="border-t border-gray-200 p-3">
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {quickReplies.slice(0, 6).map((reply) => (
                    <button
                      key={reply}
                      type="button"
                      className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] text-gray-600 hover:bg-gray-100"
                      onClick={() => setText((current) => (current ? `${current} ${reply}` : reply))}
                    >
                      {reply.length > 38 ? `${reply.slice(0, 38)}…` : reply}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void send(); } }}
                    placeholder="اكتب رسالتك..."
                    className={ui.input}
                  />
                  <button type="button" className={ui.primaryButton} onClick={() => void send()} disabled={!text.trim()}>إرسال</button>
                </div>
              </div>
            </>
          ) : (
            <EmptyState>اختر محادثة لعرض الرسائل</EmptyState>
          )}
        </div>
      </div>
    </div>
  );
}

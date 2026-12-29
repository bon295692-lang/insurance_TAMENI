import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";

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
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeId, setActiveId] = useState("");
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
        setThreads(result.items);
        setActiveId((current) => current || result.items[0]?.id || "");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل المحادثات"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    apiFetch<{ value: unknown }>("/admin/settings/quickReplies")
      .then((result) => {
        if (Array.isArray(result.value)) setQuickReplies(result.value.map(String));
      })
      .catch(() => undefined);
  }, [load]);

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
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">الدردشة</h1>
          <p className="mt-1 text-sm text-slate-500">محادثات الدعم الفني مع الزوار.</p>
        </div>
        <button type="button" className="btn-ghost" onClick={load}>{loading ? "جاري التحميل..." : "تحديث"}</button>
      </div>

      {error ? <div className="card mb-4 border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}
      {message ? <div className="card mb-4 border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</div> : null}

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-800">آخر الرسائل</div>
          <div className="max-h-[480px] divide-y divide-slate-100 overflow-y-auto">
            {threads.map((thread) => {
              const last = thread.messages[thread.messages.length - 1];
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => setActiveId(thread.id)}
                  className={`block w-full px-4 py-3 text-right text-sm transition ${activeId === thread.id ? "bg-brand-50" : "hover:bg-slate-50"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">{thread.visitor.city ?? "زائر"} · {thread.visitorId.slice(0, 6)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${thread.status === "closed" ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-700"}`}>
                      {thread.status === "closed" ? "مغلقة" : thread.status === "archived" ? "مؤرشفة" : "مفتوحة"}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-xs text-slate-400">{last?.body ?? "لا توجد رسائل بعد"}</div>
                  <div className="mt-1 text-[10px] text-slate-400">{formatDateTime(thread.updatedAt)}</div>
                </button>
              );
            })}
            {!loading && threads.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-slate-400">لا توجد رسائل بعد</div>
            ) : null}
          </div>
        </div>

        <div className="card flex min-h-[480px] flex-col">
          {active ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">المحادثة {active.visitorId.slice(0, 8)}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{active.visitor.device ?? "—"} · {active.visitor.country ?? "—"}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100" onClick={() => void updateThread("close")}>غلق المحادثة</button>
                  <button type="button" className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100" onClick={() => void updateThread("archive")}>أرشفة</button>
                  <button type="button" className="rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50" onClick={() => { if (window.confirm("حذف المحادثة؟")) void updateThread("delete"); }}>حذف المحادثة</button>
                </div>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {active.messages.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-400">لا توجد رسائل بعد. ابدأ المحادثة!</p>
                ) : (
                  active.messages.map((item) => (
                    <div key={item.id} className={`flex ${item.senderType === "admin" ? "justify-start" : "justify-end"}`}>
                      <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm leading-6 ${item.senderType === "admin" ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-800"}`}>
                        <div className="whitespace-pre-wrap">{item.body}</div>
                        <div className={`mt-1 text-[10px] ${item.senderType === "admin" ? "text-white/70" : "text-slate-400"}`}>{formatDateTime(item.createdAt)}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="border-t border-slate-100 p-3">
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {quickReplies.slice(0, 6).map((reply) => (
                    <button
                      key={reply}
                      type="button"
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-100"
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
                    onKeyDown={(event) => { if (event.key === "Enter") void send(); }}
                    placeholder="اكتب رسالتك..."
                    className="field flex-1"
                  />
                  <button type="button" className="btn-primary" onClick={() => void send()} disabled={!text.trim()}>إرسال</button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm text-slate-400">اختر محادثة لعرض الرسائل</div>
          )}
        </div>
      </div>
    </div>
  );
}

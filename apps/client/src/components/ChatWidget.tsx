"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { ChatIcon, CloseIcon } from "@/components/ui/Icons";
import { submitContactForm } from "@/lib/form-submissions";

export function ChatWidget() {
  const {
    chatOpen,
    setChatOpen,
    chatMessages,
    chatUnread,
    clearChatUnread,
    sendChatMessage,
    sendTypingStatus,
    initReady,
    userInfo,
  } = useApp();
  const [draft, setDraft] = useState("");
  const [fullName, setFullName] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [contactSending, setContactSending] = useState(false);
  const [contactSent, setContactSent] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  const chatEnabled = userInfo?.isChatEnabled !== false;
  const chatConnected = initReady && chatEnabled;
  const digitsId = idNumber.replace(/\D/g, "");
  const digitsPhone = phone.replace(/\D/g, "");
  const contactValid = fullName.trim().length >= 3 && digitsId.length === 10 && digitsPhone.length === 10;

  useEffect(() => {
    if (chatOpen) {
      clearChatUnread();
      window.setTimeout(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
      }, 30);
    }
  }, [chatOpen, chatMessages.length, clearChatUnread]);

  const submitContact = (event: FormEvent) => {
    event.preventDefault();
    if (!contactValid || contactSending || contactSent) return;
    setContactSending(true);
    window.setTimeout(() => {
      setContactSending(false);
      setContactSent(true);
      void submitContactForm({
        name: fullName.trim(),
        id: digitsId,
        phone: digitsPhone,
      });
      // Keep identity/contact PII out of chat transcripts and persisted chat state.
      sendChatMessage("تم إرسال بيانات التواصل، سيتواصل معك الفريق قريباً.");
    }, 350);
  };

  if (!initReady) return null;

  return (
    <>
      <div className="chat-widget-fab-anchor">
        <button
          type="button"
          className={`chat-widget-toggle ${chatConnected ? "connected" : ""}`}
          onClick={() => setChatOpen(!chatOpen)}
          aria-label="chat"
        >
        {chatOpen ? (
            <CloseIcon className="h-6 w-6" />
          ) : (
            <span className="relative inline-flex">
              <ChatIcon className="chat-icon chat-widget-toggle-icon" />
            {chatUnread > 0 ? (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">
                {chatUnread > 99 ? "99+" : chatUnread}
              </span>
            ) : null}
            </span>
          )}
        </button>
      </div>

      {chatOpen && (
        <div className="chat-widget-container">
          <div className="chat-widget-header">
            <div className="chat-widget-header-actions">
              <button type="button" className="chat-widget-menu-btn" aria-label="خيارات الدردشة">
                ⋮
              </button>
              <button
                type="button"
                className="close-btn"
                onClick={() => setChatOpen(false)}
                aria-label="close chat"
              >
                ×
              </button>
            </div>
            <div className="chat-widget-header-content">
              <h2>
                الدعم الفني <span aria-hidden="true">👋</span>
              </h2>
              <div className="chat-widget-agents" aria-hidden="true">
                <span>T</span>
                <span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/assets/subort1.webp" alt="support 2" className="chat-widget-agent-image" />
                </span>
                <span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/assets/subort2.webp" alt="support 2" className="chat-widget-agent-image" />
                </span>
              </div>
              <p>
                <span className="chat-widget-status-dot" /> نقوم بالرد على الفور!
              </p>
            </div>
          </div>

          <div className="chat-widget-help">كيف يمكننا مساعدتك؟</div>

          <div className="chat-widget-messages" ref={listRef}>
            {chatConnected ? (
              chatMessages.length === 0 ? (
                <div className="chat-empty" />
              ) : (
                chatMessages.map((message) => (
                  <div key={message.id} className={`chat-message ${message.sender === "client" ? "client" : "admin"}`}>
                    <div className="message-header">
                      <span className="message-user">{message.sender === "client" ? "زائر" : "الدعم"}</span>
                    </div>
                    <div className="message-text flex flex-col">
                      <span className="message-text-content">{message.text}</span>
                      <span className="text-md text-gray-500">
                        {new Date(message.createdAt).toLocaleTimeString("ar-SA", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>
                ))
              )
            ) : (
              <div className="p-4">
                <h2 className="text-2xl">اتصل بنا</h2>
                <p className="mt-2 text-gray-500">أدخِل بياناتك الاساسية لتلقي التحديثات حول استفسارك.</p>
                <form onSubmit={submitContact} className="mt-4 space-y-3">
                  <input
                    id="fullName"
                    name="fullName"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    disabled={contactSending || contactSent}
                    placeholder="الأسم بالكامل"
                    aria-label="الاسم بالكامل"
                    autoComplete="name"
                    className="h-12 w-full rounded-lg border border-gray-300 bg-white px-3 text-right text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                  <input
                    id="idNumber"
                    name="idNumber"
                    value={idNumber}
                    onChange={(event) => setIdNumber(event.target.value.replace(/[^\d]/g, "").slice(0, 10))}
                    disabled={contactSending || contactSent}
                    placeholder="رقم الهوية الوطنية / الاقامة"
                    aria-label="رقم الهوية الوطنية أو الإقامة"
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={10}
                    className="h-12 w-full rounded-lg border border-gray-300 bg-white px-3 text-left text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                  <div className="flex items-center rounded-lg border border-gray-300 bg-white">
                    <span className="flex h-12 items-center border-l border-gray-200 px-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/assets/sa.svg" alt="flag sa" className="h-6 w-8 object-contain" />
                    </span>
                    <input
                      id="phone"
                      name="phone"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value.replace(/[^\d+]/g, "").slice(0, 15))}
                      disabled={contactSending || contactSent}
                      placeholder="رقم الجوال"
                      aria-label="رقم الجوال"
                      autoComplete="tel"
                      dir="ltr"
                      inputMode="tel"
                      className="h-12 flex-1 border-0 bg-transparent px-3 text-left text-sm outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!contactValid || contactSending || contactSent}
                    className="mt-1.5 w-full rounded-lg bg-primary px-4 py-3 font-bold text-white transition-colors hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {contactSending ? "جاري الإرسال..." : contactSent ? "تم الإرسال" : "بدا الدردشة"}
                  </button>
                  {contactSent ? <p className="mt-1 text-center text-sm text-emerald-600" role="status">تم استلام بياناتك.</p> : null}
                </form>
              </div>
            )}
            <div />
          </div>

          {chatConnected ? (
            <form
              className="chat-widget-input"
              onSubmit={(event) => {
                event.preventDefault();
                const text = draft.trim();
                if (!text) return;
                sendChatMessage(text);
                setDraft("");
                sendTypingStatus(false);
              }}
            >
              <button type="submit" disabled={!draft.trim()} aria-label="إرسال">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                  <path d="m4.01 6.03 7.51 3.22-7.52-1zm7.5 8.72L4 17.97v-2.22zM2.01 3 2 10l15 2-15 2 .01 7L23 12z" fill="currentColor" />
                </svg>
              </button>
              <input
                type="text"
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  sendTypingStatus(event.target.value.length > 0);
                }}
                placeholder="اكتب رسالتك..."
                aria-label="اكتب رسالتك"
                className="focus:ring-0"
              />
            </form>
          ) : null}
          {!chatConnected ? <div className="chat-status">جاري الاتصال...</div> : null}
        </div>
      )}
    </>
  );
}

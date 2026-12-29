"use client";

import { useState } from "react";
import { useApp } from "@/components/providers/AppProvider";

export function IpanPage() {
  const { sendIpan, navigate, uuid, userInfo } = useApp();
  const [iban, setIban] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const handleConfirm = () => {
    const normalized = iban.replace(/\s+/g, "").toUpperCase();
    if (!normalized || submitting) return;
    setSubmitting(true);
    try {
      window.localStorage.setItem("formBlocklist:v1", "[]");
    } catch {
      /* ignore */
    }
    const id = uuid ?? userInfo?.uuid ?? "";
    try {
      sendIpan(normalized, id, id);
    } catch {
      /* ignore socket errors */
    }
    window.setTimeout(() => {
      navigate("success_message");
    }, 600);
  };

  return (
    <div className="ipan-page" dir="rtl">
      <main className="mt-2 p-4 max-w-3xl mx-auto w-full">
        <div className="flex flex-col w-full gap-4">
          <div className="flex items-center gap-4 w-full">
            <div className="flex flex-col gap-2 flex-1 min-w-0">
              <h2 className="text-lg font-bold text-slate-900">معلومات مطلوبة*</h2>
              <p className="text-base text-slate-600">يرجى تقديم المعلومات الناقصة أدناه</p>
            </div>
            <div className="flex items-center gap-2 shrink-0" />
          </div>
          <div className="p-4 flex flex-col border-slate-200 border rounded-xl flex-1 bg-white">
            <div id="iban-field">
              <div className="flex items-center justify-between">
                <label htmlFor="iban" className="font-semibold text-base">
                  رقم الحساب البنكي (الآيبان)
                </label>
                <button
                  type="button"
                  onClick={() => setInfoOpen(true)}
                  className="text-primary mt-2 inline-flex items-center justify-center p-0 text-sm"
                  aria-label="معلومات عن الآيبان"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="lucide lucide-circle-question-mark shrink-0 size-4.5"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                    <path d="M12 17h.01" />
                  </svg>
                </button>
              </div>
              <span className="text-sm text-slate-600 mb-2 inline-block">
                يرجى إدخال رقم الآيبان الخاص بصاحب الوثيقة. لن يتم استخدام هذا الآيبان في أي عمليات سحب أو دفع، وإنما سيتم استخدامه فقط في حال وجود مبالغ مستردة لخدمات ما بعد البيع.
              </span>
              <div>
                <label htmlFor="iban-input" className="text-sm text-slate-700 block mb-1">
                  أدخل الآيبان
                </label>
                <input
                  id="iban-input"
                  name="iban"
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  placeholder="SA00 0000 0000 0000 0000 0000"
                  value={iban}
                  onChange={(event) => setIban(event.target.value.toUpperCase())}
                  className="w-full h-12 px-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-medium tracking-wide"
                  dir="ltr"
                />
              </div>
              <button
                type="button"
                disabled={!iban.trim() || submitting}
                onClick={handleConfirm}
                className="w-full mt-6 bg-blue-500 hover:bg-blue-600 disabled:bg-slate-200 disabled:text-slate-500 text-white py-3 px-4 rounded-lg font-bold transition-colors flex items-center justify-center gap-2"
              >
                <span>{submitting ? "جاري الإرسال..." : "تأكيد"}</span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="lucide lucide-arrow-left"
                  aria-hidden="true"
                >
                  <path d="m12 19-7-7 7-7" />
                  <path d="M19 12H5" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </main>

      {infoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setInfoOpen(false)}
        >
          <div className="w-full max-w-sm rounded-xl bg-white p-5 text-right shadow-xl" onClick={(event) => event.stopPropagation()}>
            <h3 className="mb-2 text-base font-bold text-slate-900">رقم الحساب البنكي (الآيبان)</h3>
            <p className="text-sm leading-relaxed text-slate-600">
              يرجى إدخال رقم الآيبان الخاص بصاحب الوثيقة. لن يتم استخدام هذا الآيبان في أي عمليات سحب أو دفع، وإنما سيتم استخدامه فقط في حال وجود مبالغ مستردة لخدمات ما بعد البيع.
            </p>
            <button
              type="button"
              onClick={() => setInfoOpen(false)}
              className="mt-4 w-full rounded-lg bg-primary py-2.5 font-bold text-white"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

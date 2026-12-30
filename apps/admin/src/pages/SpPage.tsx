import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAdminI18n } from "../context/LanguageContext";
import { Badge, PageHeader, Panel, ui } from "../components/AdminUI";
import { RefreshIcon } from "../components/AdminIcons";

type Step = "idle" | "notice" | "random" | "pin" | "face" | "done";
const stepLabels: Record<Step, string> = {
  idle: "غير نشط",
  notice: "Notice",
  random: "Random",
  pin: "PIN",
  face: "Face",
  done: "مكتمل"
};

export function SpPage() {
  const { t } = useAdminI18n();
  const [searchParams] = useSearchParams();
  const visitorId = searchParams.get("visitorId") ?? "";
  const [step, setStep] = useState<Step>("idle");
  const [entity, setEntity] = useState("");
  const [numbers, setNumbers] = useState<string[]>([]);
  const [otp, setOtp] = useState("");
  const [auto, setAuto] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const append = (line: string) => setLog((prev) => [`${new Date().toLocaleTimeString("ar-SA")} · ${line}`, ...prev]);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
  };

  const start = () => {
    clearTimers();
    setStep("notice");
    setEntity("مركز المعلومات الوطني");
    setNumbers(["3", "7"]);
    setOtp("");
    append(`بدأ طلب SP${visitorId ? ` للمستخدم ${visitorId}` : ""}: Notice`);
    if (auto) {
      schedule(() => {
        setStep("random");
        append("Random: اختر الرقم 3");
        schedule(() => {
          setStep("pin");
          append("PIN: تم إدخال رمز نفاذ");
          schedule(() => {
            setStep("face");
            append("Face: تم التحقق بالسمات الحيوية");
            schedule(() => {
              setStep("done");
              append("تم القبول — اكتملت الموافقة على طلب الخدمة");
            }, 700);
          }, 700);
        }, 900);
      }, 800);
    }
  };

  const submitOtp = () => {
    if (!/^\d{4,8}$/.test(otp.trim())) {
      append("أدخل رمز التحقق (4-8 أرقام)");
      return;
    }
    append(`✓ تم إرسال الرمز ${otp.trim()}`);
    setStep("pin");
    schedule(() => {
      setStep("face");
      append("جاري القبول التلقائي (Random → PIN → Face)…");
      schedule(() => {
        setStep("done");
        append("تم القبول");
      }, 700);
    }, 700);
  };

  const reset = () => {
    clearTimers();
    setStep("idle");
    setEntity("");
    setNumbers([]);
    setOtp("");
    setLog([]);
  };

  return (
    <div className="p-4 admin-page-padding ui-stack">
      <PageHeader
        title={t("طلبات SP")}
        description={t("متابعة طلبات مزود الخدمة (نفاذ) ومحاكاة Notice → Random → PIN → Face.")}
        actions={
          <>
            <Badge tone="purple">{t("محاكاة")}</Badge>
            <button type="button" className={ui.outlineButton} onClick={reset}>
              <RefreshIcon className="w-4 h-4" /> {t("إعادة المحاولة")}
            </button>
            <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${step === "idle" ? "bg-gray-100 text-gray-500" : step === "done" ? "bg-green-50 text-green-700" : "bg-blue-50 text-blue-700"}`} role="status" aria-live="polite">
              <span className={`h-2 w-2 rounded-full ${step === "idle" ? "bg-gray-400" : step === "done" ? "bg-green-500" : "animate-pulse bg-green-500"}`} />
              {step === "idle" ? t("SP غير نشط") : step === "done" ? t("مكتمل") : t("SP نشط")}
            </span>
          </>
        }
      />
      {visitorId ? (
        <div className="admin-readonly-banner" dir="ltr">visitorId: {visitorId}</div>
      ) : null}

      <div className="ui-section-grid">
        <Panel title={t("حالة الطلب")}>
          <div className="p-4">
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div><div className="text-xs text-gray-500">{t("الخطوة")}:</div><div className="mt-1 font-semibold">{t(stepLabels[step])}</div></div>
              <div><div className="text-xs text-gray-500">{t("الجهة")}:</div><div className="mt-1 font-semibold">{entity || "—"}</div></div>
              <div><div className="text-xs text-gray-500">{t("الأرقام")}:</div><div className="mt-1 font-mono">{numbers.length ? numbers.join(", ") : "—"}</div></div>
              <div><div className="text-xs text-gray-500">{t("آخر SP")}:</div><div className="mt-1 text-xs text-gray-600 break-words">{log[0] ?? "—"}</div></div>
            </div>

            <div className="mt-4 rounded-md border border-gray-200 bg-gray-50 p-3 text-xs leading-6 text-gray-600">
              Notice → Random → PIN → Face تلقائياً على الخادم. أرسل رقم نفاذ عند Random.
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className={ui.primaryButton} onClick={start}>
                {t("بدء طلب SP")}
              </button>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={auto} onChange={(event) => setAuto(event.target.checked)} className="h-4 w-4" />
                جاري القبول التلقائي (Random → PIN → Face)…
              </label>
            </div>

            {step === "random" ? (
              <div className="mt-4 rounded-md border border-blue-100 bg-blue-50 p-4">
                <label className="text-sm font-semibold text-blue-700 block" htmlFor="sp-otp">{t("إدخال رمز التحقق")}</label>
                <div className="mt-2 flex gap-2 flex-wrap">
                  <input
                    id="sp-otp"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 8))}
                    className={ui.input + " max-w-[180px]"}
                    placeholder={t("رمز OTP")}
                    inputMode="numeric"
                    dir="ltr"
                  />
                  <button type="button" className={ui.primaryButton} onClick={submitOtp}>{t("إرسال الرمز")}</button>
                </div>
              </div>
            ) : null}

            {step !== "idle" && step !== "done" ? (
              <p className="mt-4 text-xs text-gray-500" role="status" aria-live="polite">⏳ {t("في انتظار الرمز")} · {stepLabels[step]}</p>
            ) : null}
            {step === "done" ? <p className="mt-4 text-sm font-semibold text-green-700" role="status">تم القبول — اكتملت الموافقة على طلب مزود الخدمة</p> : null}
          </div>
        </Panel>

        <Panel title={<span>{t("سجل الخطوات")} <Badge tone="neutral">{log.length}</Badge></span>}>
          <div className="p-4">
            <ul className="space-y-2 text-xs" aria-live="polite">
              {log.length === 0 ? <li className="text-gray-500">{t("لا توجد طلبات بعد.")}</li> : null}
              {log.map((line, index) => (
                <li key={`${line}-${index}`} className="rounded border border-gray-100 px-2 py-1.5 text-gray-600 break-words">{line}</li>
              ))}
            </ul>
          </div>
        </Panel>
      </div>
    </div>
  );
}

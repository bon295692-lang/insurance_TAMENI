import { useEffect, useRef, useState } from "react";
import { Badge, PageHeader, ui } from "../components/AdminUI";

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
  const [step, setStep] = useState<Step>("idle");
  const [entity, setEntity] = useState("");
  const [numbers, setNumbers] = useState<string[]>([]);
  const [otp, setOtp] = useState("");
  const [auto, setAuto] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const append = (line: string) => setLog((prev) => [`${new Date().toLocaleTimeString("ar-SA")} · ${line}`, ...prev].slice(0, 30));

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
  };

  const start = () => {
    setStep("notice");
    setEntity("مركز المعلومات الوطني");
    setNumbers(["3", "7"]);
    setOtp("");
    append("بدأ طلب SP: Notice");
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

  return (
    <div className="p-4 ui-stack">
      <PageHeader
        title="طلبات SP"
        description="متابعة طلبات مزود الخدمة (نفاذ) ومحاكاة Notice → Random → PIN → Face."
        actions={
          <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${step === "idle" ? "bg-gray-100 text-gray-500" : step === "done" ? "bg-green-50 text-green-700" : "bg-blue-50 text-blue-700"}`}>
            <span className={`h-2 w-2 rounded-full ${step === "idle" ? "bg-gray-400" : "animate-pulse bg-green-500"}`} />
            {step === "idle" ? "SP غير نشط" : "SP نشط"}
          </span>
        }
      />

      <div className="ui-section-grid">
        <section className="border border-gray-200 rounded-md bg-white">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">حالة الطلب</div>
          <div className="p-4">
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div><div className="text-xs text-gray-500">الخطوة:</div><div className="mt-1 font-semibold">{stepLabels[step]}</div></div>
              <div><div className="text-xs text-gray-500">الجهة:</div><div className="mt-1 font-semibold">{entity || "—"}</div></div>
              <div><div className="text-xs text-gray-500">الأرقام:</div><div className="mt-1 font-mono">{numbers.length ? numbers.join(", ") : "—"}</div></div>
              <div><div className="text-xs text-gray-500">آخر SP:</div><div className="mt-1 text-xs text-gray-600 break-words">{log[0] ?? "—"}</div></div>
            </div>

            <div className="mt-4 rounded-md border border-gray-200 bg-gray-50 p-3 text-xs leading-6 text-gray-600">
              Notice → Random → PIN → Face تلقائياً على الخادم. أرسل رقم نفاذ عند Random.
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className={ui.primaryButton} onClick={start}>بدء طلب SP</button>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={auto} onChange={(event) => setAuto(event.target.checked)} className="h-4 w-4" />
                جاري القبول التلقائي (Random → PIN → Face)…
              </label>
            </div>

            {step === "random" ? (
              <div className="mt-4 rounded-md border border-blue-100 bg-blue-50 p-4">
                <div className="text-sm font-semibold text-blue-700">أدخل رمز التحقق</div>
                <div className="mt-2 flex gap-2 flex-wrap">
                  <input value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 8))} className={ui.input + " max-w-[180px]"} placeholder="رمز OTP" inputMode="numeric" dir="ltr" />
                  <button type="button" className={ui.primaryButton} onClick={submitOtp}>إرسال الرمز</button>
                </div>
              </div>
            ) : null}

            {step !== "idle" && step !== "done" ? (
              <p className="mt-4 text-xs text-gray-500">⏳ في انتظار الرمز · {stepLabels[step]}</p>
            ) : null}
            {step === "done" ? <p className="mt-4 text-sm font-semibold text-green-700">تم القبول — اكتملت الموافقة على طلب مزود الخدمة</p> : null}
          </div>
        </section>

        <section className="border border-gray-200 rounded-md bg-white">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">سجل الخطوات <Badge tone="neutral">{log.length}</Badge></div>
          <div className="p-4">
            <ul className="space-y-2 text-xs">
              {log.length === 0 ? <li className="text-gray-500">لا توجد طلبات بعد.</li> : null}
              {log.map((line, index) => (
                <li key={`${line}-${index}`} className="rounded border border-gray-100 px-2 py-1.5 text-gray-600 break-words">{line}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

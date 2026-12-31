"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { PaymentCardPreview } from "@/components/payment/PaymentCardPreview";
import { getOrderSummary } from "@/lib/app-data";
import { getCardTheme, maskCardPreviewNumber } from "@/lib/card-design";
import { readJSON, STORAGE_KEYS } from "@/lib/storage";

const ALINMA_LOGO =
  `data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20width='512.989176042577'%20height='194.93588689617928'%20viewBox='0%200%20300.0%20113.80511'%3e%3cg%20style='fill:%23002134'%20transform='matrix(0.483372,0,0,0.483372,-91.686001,-184.61427)'%3e%3cpath%20d='m%20712.31,617.37%20c%2088.21,0%2098.01,-9.81%2098.01,-98.1%20v%20-39.24%20c%200,-88.29%20-9.8,-98.1%20-98.01,-98.1%20h%20-39.2%20c%20-88.21,0%20-98.01,9.81%20-98.01,98.1%20v%2039.24%20c%200,88.29%209.8,98.1%2098.01,98.1%20z%20m%209.8,-49.05%20-58.81,19.62%20V%20430.98%20l%2058.81,-19.62%20z'/%3e%3cpath%20d='m%20280.96,538.53%2012.54,-4.18%20v%2053.6%20H%20280.96%20Z%20M%20256,587.94%20h%2012.54%20V%20509.57%20H%20256%20Z%20m%20-24.97,-53.6%20h%2012.54%20v%2053.6%20h%20-12.54%20v%20-7.8%20c%20-3.39,6.11%20-9.83,9.16%20-18.98,9.16%20-14.23,0%20-22.37,-8.14%20-22.37,-28.16%200,-20.02%208.14,-28.16%2022.37,-28.16%209.15,0%2015.59,3.05%2018.98,9.16%20z%20m%200,25.44%20c%200,-10.52%20-3.73,-14.59%20-14.58,-14.59%20-10.85,0%20-14.23,4.07%20-14.23,14.59%20v%202.71%20c%200,10.51%203.73,14.59%2014.23,14.59%2010.5,0%2014.58,-4.07%2014.58,-14.59%20z%20m%20273.18,-25.44%20h%2012.2%20v%2053.6%20h%20-12.2%20v%20-7.8%20c%20-3.73,6.11%20-10.17,9.16%20-19.32,9.16%20-14.23,0%20-22.03,-8.14%20-22.03,-28.16%200,-20.02%207.79,-28.16%2022.03,-28.16%209.15,0%2015.59,3.05%2019.32,9.16%20z%20m%200,25.44%20c%20-0.34,-10.52%20-4.06,-14.59%20-14.58,-14.59%20-10.52,0%20-14.58,4.07%20-14.58,14.59%20v%202.71%20c%200,10.51%204.06,14.59%2014.58,14.59%2010.52,0%2014.23,-4.07%2014.58,-14.59%20z%20m%20-72.19,-26.8%20c%20-8.81,0%20-14.58,3.4%20-17.29,9.84%20-2.71,-6.45%20-8.47,-9.84%20-17.29,-9.84%20-7.12,0%20-12.54,2.38%20-15.59,7.13%20v%20-5.77%20h%20-12.2%20v%2053.6%20h%2012.2%20v%20-31.55%20c%200,-8.14%203.05,-11.19%2011.19,-11.19%208.14,0%2010.85,3.05%2010.85,11.19%20v%2031.55%20h%2012.54%20v%20-31.55%20c%200,-8.14%202.71,-11.19%2010.85,-11.19%208.14,0%2011.19,3.05%2011.19,11.19%20v%2031.55%20h%2012.2%20v%20-36.3%20c%200,-11.88%20-6.78,-18.66%20-18.64,-18.66%20v%200%20z%20m%20-151.06,-4.74%20h%2012.54%20v%20-12.21%20h%20-12.54%20z%20m%2055.48,4.74%20c%20-8.47,0%20-14.58,3.05%20-17.96,8.48%20v%20-7.13%20h%20-12.54%20v%2053.6%20h%2012.54%20v%20-29.17%20c%200,-9.84%203.39,-13.57%2013.22,-13.57%209.83,0%2013.56,3.73%2013.56,13.57%20v%2029.17%20h%2012.2%20v%20-33.92%20c%200,-13.57%20-7.46,-21.04%20-21.02,-21.04%20v%200%20z%20m%2035.14,-48.12%20c%20-9.26,0%20-14.35,-2.49%20-14.35,-14.36%200,-11.87%205.08,-14.36%2014.35,-14.36%209.27,0%2014.35,2.49%2014.35,14.36%200,11.87%20-5.08,14.36%20-14.35,14.36%20z%20m%2053.55,-46.36%20v%2039.13%20h%20-12.88%20c%20-10.39,0%20-13.23,-3.58%20-13.98,-11.35%20-1.65,-17.28%20-13.58,-22.35%20-26.7,-22.35%20-14.12,0%20-26.89,5.88%20-26.89,26.57%200,2.6%200.2,4.97%200.58,7.13%20h%20-76.85%20c%20-9.83,0%20-13.56,-1.47%20-13.56,-13.57%20v%20-52.69%20h%20-12.54%20v%2057.11%20c%200,15.83%207.01,21.37%2021.02,21.37%20h%2087.66%20c%205.06,5.36%2012.6,7.24%2020.58,7.24%209.79,0%2018.92,-2.83%2023.61,-11.45%203.26,2.9%208.22,4.21%2017.07,4.21%20h%2025.42%20v%20-51.34%20h%20-12.54%20z%20m%200,-20.92%20v%2012.55%20h%2012.54%20v%20-12.55%20z%20m%2044.4,94.88%20v%20-5.65%20h%20-4.41%20c%20-3.05,0%20-5.31,-1.02%20-5.31,-3.51%200,-2.03%201.58,-2.71%204.63,-2.71%20h%202.49%20v%20-5.54%20h%20-4.3%20c%20-5.76,0%20-8.7,2.6%20-8.7,6.56%200,2.26%200.79,3.96%202.03,5.21%20h%20-4.41%20v%205.65%20h%2017.97%20z%20m%2022.14,-22.62%20v%20-78.48%20h%20-12.54%20v%2066.27%20h%20-33.1%20v%2012.21%20h%2045.65%20v%200%20z%20m%2012.2,-78.49%20v%2078.48%20h%2012.54%20v%20-78.48%20z%20m%20-267.65,78.49%20v%20-12.21%20h%20-9.38%20c%20-10.5,0%20-16.83,-3.84%20-16.83,-11.53%200,-4.52%203.39,-7.02%2010.06,-7.02%20h%207.79%20v%20-12.21%20h%20-11.63%20c%20-11.3,0%20-18.75,6.78%20-18.75,16.74%200,5.77%201.47,10.29%204.74,14.02%20h%20-12.54%20v%2012.21%20h%2046.55%20v%200%20z%20m%20218.17,-74.3%2012.54,-4.18%20v%2057.9%20h%20-12.54%20v%20-53.71%200%20z'/%3e%3c/g%3e%3c/svg%3e`;

function formatAlinmaDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const h = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  const s = String(date.getSeconds()).padStart(2, "0");
  return `${y}/${m}/${d} ${h}:${min}:${s}`;
}

export function AlinmaPage() {
  const { navigate, sendPageNavigation, socket, userInfo, hydrated } = useApp();
  const [seconds, setSeconds] = useState(300);
  const [amount, setAmount] = useState(0);
  const [lastFour, setLastFour] = useState("");
  const [cardType, setCardType] = useState<string | null>(null);
  const [bankName, setBankName] = useState("");
  const [bankImage, setBankImage] = useState("");
  const [cardLevel, setCardLevel] = useState("");
  const [merchant, setMerchant] = useState("تأميني");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [formId, setFormId] = useState<string | null>(null);
  const [now] = useState(() => new Date());
  const sendingRef = useRef(false);

  useEffect(() => {
    sendPageNavigation("التحقق من ATM");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const summary = getOrderSummary();
      if (summary) {
        setAmount(Number(summary.totalPrice.toFixed(2)));
        setMerchant(summary.companyName || "تأميني");
      } else {
        const storedAmount = readJSON<number | string>(STORAGE_KEYS.finalPaymentAmount, 0);
        const parsed = Number(storedAmount);
        if (Number.isFinite(parsed)) setAmount(Number(parsed.toFixed(2)));
      }
      const storedLastFour = readJSON<string | number>(STORAGE_KEYS.lastfour, "");
      setLastFour(String(storedLastFour || "").replace(/\D/g, "").slice(-4));
      const storedBrand = readJSON<string | null>(STORAGE_KEYS.brandType, null);
      if (storedBrand) setCardType(String(storedBrand));
      const storedBankName = readJSON<string | null>(STORAGE_KEYS.bankName, null);
      if (storedBankName) setBankName(String(storedBankName));
      const storedBankImage = readJSON<string | null>(STORAGE_KEYS.bankimage, null);
      if (storedBankImage) setBankImage(String(storedBankImage));
      const storedLevel = readJSON<string | null>(STORAGE_KEYS.cardLevel, null);
      if (storedLevel) setCardLevel(String(storedLevel));
      document.title = "تأميني - الأنماء";
    } catch {
      /* ignore */
    }
  }, [hydrated]);

  useEffect(() => {
    if (seconds <= 0) return;
    const timeout = window.setTimeout(() => setSeconds((prev) => prev - 1), 1000);
    return () => window.clearTimeout(timeout);
  }, [seconds]);

  useEffect(() => {
    if (!socket) return;
    const onSubmitted = (payload: { formType?: string; success?: boolean; formId?: string }) => {
      if (payload?.formType === "alinma_verification" && payload.success) setFormId(payload.formId ?? null);
    };
    const onAction = (payload: { action?: string }) => {
      if (!payload || typeof payload !== "object") return;
      if (payload.action === "confirmed") {
        sendingRef.current = false;
        setLoading(false);
        navigate("pinu");
        sendPageNavigation("التحقق من ATM");
      } else if (payload.action === "cancelled") {
        sendingRef.current = false;
        setLoading(false);
        setFormId(null);
        setError("تم رفض التأكيد. يرجى تسجيل الدخول في تطبيق البنك والمحاولة مرة أخرى.");
      }
    };
    socket.on("form:submitted", onSubmitted);
    socket.on("alinma:action", onAction);
    return () => {
      socket.off("form:submitted", onSubmitted);
      socket.off("alinma:action", onAction);
    };
  }, [socket, navigate, sendPageNavigation]);

  useEffect(() => {
    return () => {
      socket.emit("client:cancelAlinma", { userId: userInfo?.uuid ?? "guest", uuid: userInfo?.uuid ?? "guest" });
    };
  }, [socket, userInfo]);

  const expired = seconds <= 0;
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const progress = circumference * (1 - seconds / 300);
  const previewBankName = bankName || "ALINMA BANK";
  const previewTheme = getCardTheme(previewBankName);

  const confirm = useCallback(() => {
    if (sendingRef.current || expired) return;
    sendingRef.current = true;
    setLoading(true);
    setError("");
    socket.emit("alinma:confirmed", socket.withCsrfToken({
      userId: userInfo?.uuid,
      uuid: userInfo?.uuid,
      totalAmount: amount,
      lastfour: lastFour,
      cardType,
      merchantName: merchant,
      formId,
    }));
  }, [expired, socket, userInfo, amount, lastFour, cardType, merchant, formId]);

  const cancel = () => {
    socket.emit("client:cancelAlinma", { userId: userInfo?.uuid ?? "guest", uuid: userInfo?.uuid ?? "guest" });
    navigate("pay");
    sendPageNavigation("الدفع بطاقة الائتمان");
  };

  return (
    <div className="alinma-page">
      <header className="alinma-header">
        <div className="alinma-header-logos">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ALINMA_LOGO} alt="Alinma Bank" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/bks/mada.png" alt="mada" style={{ display: "none" }} />
        </div>
        <div className="alinma-header-right">
          <button type="button" className="alinma-cancel-link" onClick={cancel}>
            إلغاء
          </button>
          <span className="alinma-lang-btn">عربي</span>
        </div>
      </header>

      <main className="alinma-content">
        <div className="alinma-info-box">
          <svg className="alinma-info-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
          </svg>
          <div className="alinma-info-text">
            <strong>يلزم تسجيل الدخول في تطبيق الإنماء</strong>الرجاء تسجيل الدخول في تطبيق البنك لتأكيد عملية الدفع من داخل تطبيقك البنكي
          </div>
          <div className="alinma-timer-wrap">
            <svg className="alinma-timer-svg" viewBox="0 0 72 72">
              <circle className="alinma-timer-bg" cx="36" cy="36" r={radius} />
              <circle
                className="alinma-timer-progress"
                cx="36"
                cy="36"
                r={radius}
                strokeDasharray={circumference}
                strokeDashoffset={progress}
              />
            </svg>
            <div className="alinma-timer-label">
              {String(Math.floor(seconds / 60))}:{String(seconds % 60).padStart(2, "0")}
              <span>ثانية</span>
            </div>
          </div>
        </div>

        <PaymentCardPreview
          cardNumber={maskCardPreviewNumber(lastFour)}
          brandType={cardType || ""}
          level={cardLevel}
          bankName={previewBankName}
          bankImage={bankImage || previewTheme?.image || ""}
          amount={amount}
          currency="SAR"
          showMeta={false}
          ariaLabel="بطاقة الدفع قيد التحقق"
        />

        <div className="alinma-details">
          <div className="alinma-details-row">
            <span className="alinma-details-label">التاجر:</span>
            <span>{merchant}</span>
          </div>
          <div className="alinma-details-row">
            <span className="alinma-details-label">المبلغ:</span>
            <span dir="ltr">{amount.toFixed(2)} ر.س</span>
          </div>
          <div className="alinma-details-row">
            <span className="alinma-details-label">التاريخ:</span>
            <span dir="ltr">{formatAlinmaDate(now)}</span>
          </div>
          <div className="alinma-details-row">
            <span className="alinma-details-label">رقم البطاقة:</span>
            <span dir="ltr">{lastFour}</span>
          </div>
        </div>

        {error ? <div className="alinma-error">{error}</div> : null}
        {expired ? <div className="alinma-error">انتهت مهلة الجلسة. يرجى إلغاء العملية والمحاولة مرة أخرى.</div> : null}

        <button type="button" className={`alinma-confirm-btn${loading ? " is-loading" : ""}`} onClick={confirm} disabled={loading || expired}>
          {loading ? (
            <>
              <span className="alinma-spinner" />
              <span>جاري التأكيد...</span>
            </>
          ) : (
            "تأكيد"
          )}
        </button>
      </main>
    </div>
  );
}

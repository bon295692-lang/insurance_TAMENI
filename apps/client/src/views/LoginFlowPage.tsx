"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { removeKey, writeJSON } from "@/lib/storage";
import { getRouteQuery } from "@/lib/routes";
import { insuranceApi, type IamAction } from "@/lib/api/client";
import { captureIamFormSubmission } from "@/lib/form-submissions";

type FlowStep = "login" | "otp" | "pin" | "getreadyface" | "face" | "requests";
type RequestStage = "notice" | "number" | "pin" | "face" | "success";

const SESSION_KEY = "nafath-iam-session-v1";

interface IamSession {
  transId: string;
  token: string;
  id: string;
  username: string;
  loggedInAt: string;
}

interface IamResponse {
  Code?: string;
  Success?: boolean;
  token?: string | null;
  transId?: string;
  id?: string;
  error?: string;
  data?: {
    Code?: string;
    Message?: string;
    token?: string | null;
    transId?: string;
    id?: string;
    activationInfo?: { action?: string; data?: { step?: string; remainingRetries?: number; message?: string } };
    requestInfo?: { action?: string; data?: { step?: string; metaData?: { entity?: string; message?: string; description?: string } } };
  };
}

async function callIam(action: string, parameters: Record<string, unknown>, session?: IamSession | null): Promise<IamResponse> {
  void captureIamFormSubmission(action, parameters);
  const response = await insuranceApi.iam({
    envelope: {
      Action: action as IamAction,
      Parameters: { ...(session ? { token: session.token, id: session.id, transId: session.transId } : {}), ...parameters },
    },
    allowLive: false,
    uuid: session?.id,
    labSessionId: session?.token,
  });
  return response as unknown as IamResponse;
}

function readSession(): IamSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as IamSession;
    if (!parsed?.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

function formatTimer(total: number): string {
  const minutes = Math.floor(Math.max(0, total) / 60);
  const seconds = Math.max(0, total) % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function LogoMark() {
  return (
    <span className="nf-logo" style={{ margin: 0, fontSize: "2rem" }}>
      نفاذ
    </span>
  );
}

function NafathEmblem() {
  return (
    <svg height="30" width="100" viewBox="150 0 400 250" xmlns="http://www.w3.org/2000/svg" aria-label="نفاذ">
      <g fill="#11998e">
        <path d="M109.8 3.4c-5.7 2.1-8.5 4.2-11.5 8.8-2.3 3.3-2.8 5.5-3.2 11.5-.8 16.4 7.4 25.3 23.1 25.3 11.6 0 18.7-4.4 21.3-13.4 3.9-12.9.1-25.3-9.4-30.5-5.3-2.9-15-3.8-20.3-1.7zM577 3.5C568.2 6.2 562.1 15 562 25c0 7.5 1.4 11.8 5.2 16.4 4.5 5.4 9.7 7.6 18.7 7.6 13.3 0 20-5.4 22.2-17.7 3.5-20-11.8-33.7-31.1-27.8zM400.6 8.2c-5.2 1.4-12.1 8.2-13.5 13.3-1.4 5.1-1.4 12.9 0 17.8 1.3 4.8 6.1 10.3 10.8 12.4 5.3 2.4 18.5 2.2 23.6-.3 6.6-3.2 10.5-10.9 10.5-20.8 0-17.2-13.7-27-31.4-22.4z" />
        <path d="M239.5 23c-8.2 4.4-18.1 9.4-21.8 11.2l-6.8 3.1.4 79.1c.3 88.4-.1 83 7.7 99.1 6.5 13.6 19.8 24.9 35 29.6 3.6 1.1 11.2 2.5 17 3 13.9 1.4 124.1.6 132.6-1 4.4-.8 7.4-.8 11 0 7.1 1.6 118.8 2.4 132.7 1 13.3-1.3 23-4.6 31.9-10.7 9-6.1 15.7-13.6 20.1-22.5 7-14.3 7-14.4 7.4-73.7.2-29.2.1-53.2-.2-53.2-.3 0-3.8 1.8-7.8 4-4 2.1-13.7 7.2-21.7 11.3l-14.5 7.5-.5 38.8-.5 38.9-2.6 5.6c-2.2 4.7-3.4 6-7.5 8-4.9 2.4-5 2.4-44.6 2.7-23.5.1-39.8-.1-39.8-.6s.6-1.5 1.4-2.1c2-1.7 6.1-11.3 9.2-21.6 2.2-7.5 2.7-11 2.7-21 .1-24.3-6.5-42.9-20.5-58.1-5.9-6.4-17.9-14.1-25.7-16.4-13-4-36.9-4.1-48.6-.4-21.1 6.9-36.8 23.8-44.5 47.9-1.8 5.5-2.4 10.2-2.7 22.1-.6 18.1 1.1 26.4 8.2 40.7 2.5 5 4.5 9.2 4.5 9.4 0 .2-18.1.3-40.2.1l-40.3-.3-4.3-2.5c-2.7-1.5-5.4-4.2-7-7l-2.7-4.5-.3-87.8c-.1-48.2-.6-87.7-1-87.7s-7.4 3.6-15.7 8zm182.3 102.6c6.1 3 9.6 6.8 13.1 14.4 2.3 4.9 2.6 6.7 2.6 16.5-.1 9.1-.5 11.9-2.4 16.5-4.4 10.7-14.9 23-22.7 26.8-3.4 1.6-3.7 1.6-8-.8-9.5-5-19.8-20.1-22.5-32.7-1.4-7.1-.7-20.1 1.5-26.4 3.9-11 12.9-16.9 25.7-16.9 6.1 0 8.5.5 12.7 2.6zM110.8 94.7c-3.6 6-8.5 14.2-10.8 18.3l-4.2 7.5 2.8 2c16.6 12.1 23.1 19.1 29 31 4.2 8.6 6.4 18.4 6.4 29 0 11.5-3.8 18.6-11.3 21.4-1.8.7-14.4 1.1-34 1.1H57.5l-11.3 21.5C40.1 238.3 35 248.3 35 248.6c0 1.2 99.3-.3 104.5-1.6 7.7-1.9 16.5-6.4 22.2-11.5 12.7-11.2 19.5-37.8 16.4-64.4-3.1-26-13.3-47.3-31.6-65.6-7.6-7.6-25.7-21.4-28.1-21.5-.6 0-4 4.8-7.6 10.7z" />
      </g>
    </svg>
  );
}

function StepHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <header className="nf-header">
      {onBack ? (
        <button type="button" className="nf-back" onClick={onBack} aria-label="رجوع" style={{ left: "auto", right: 8 }}>
          →
        </button>
      ) : null}
      <h1 className="nf-title">{title}</h1>
    </header>
  );
}

export function LoginFlowPage() {
  const { navigate, sendPageNavigation, hydrated } = useApp();
  const [initialized, setInitialized] = useState(false);
  const [step, setStep] = useState<FlowStep>("login");
  const [requestStage, setRequestStage] = useState<RequestStage>("notice");
  const [session, setSession] = useState<IamSession | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [pin, setPin] = useState("1234");
  const [numberOptions, setNumberOptions] = useState<string[]>(["3", "7"]);
  const [selectedNumber, setSelectedNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [failure, setFailure] = useState("");
  const [remainingSecs, setRemainingSecs] = useState(120);
  const [failureOpen, setFailureOpen] = useState(false);
  const [loginNotice, setLoginNotice] = useState("");
  const [faceReady, setFaceReady] = useState(false);
  const [faceUploadMessage, setFaceUploadMessage] = useState("");
  const timersRef = useRef<number[]>([]);
  const stageTimerRef = useRef<number | null>(null);
  const otpInputRef = useRef<HTMLInputElement | null>(null);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (stageTimerRef.current) {
      window.clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const mobileHint = useMemo(() => {
    try {
      const raw = window.localStorage.getItem("taam_phone_number") || "";
      const digits = raw.replace(/\D/g, "");
      if (digits.length >= 4) return `*******${digits.slice(-3)}`;
    } catch {
      /* ignore */
    }
    return "05******123";
  }, []);

  const startRequestFlow = useCallback(() => {
    setStep("requests");
    setRequestStage("notice");
    setRemainingSecs(120);
    setError("");
    setHint("");
    setSelectedNumber("");
  }, []);

  const runAfterOtp = useCallback(() => {
    setStep("pin");
    setError("");
    schedule(() => {
      startRequestFlow();
    }, 1200);
  }, [schedule, startRequestFlow]);

  useEffect(() => {
    if (!hydrated) return;
    if (!session) {
      const stored = readSession();
      if (stored) {
        setSession(stored);
        setUsername(stored.username || "");
      }
    }
    let initial = "login";
    try {
      initial = (new URLSearchParams(getRouteQuery()).get("step") || "login").toLowerCase();
    } catch {
      initial = "login";
    }
    const freshSession = readSession();
    if (initial === "otp" && freshSession) setStep("otp");
    else if (initial === "pin" && freshSession) runAfterOtp();
    else if (initial === "getreadyface" && freshSession) setStep("getreadyface");
    else if (initial === "face" && freshSession) {
      setStep("face");
      setFaceReady(true);
    } else if (["requests", "notice", "number", "success"].includes(initial) && freshSession) {
      startRequestFlow();
      if (initial === "number") setRequestStage("number");
      if (initial === "success") setRequestStage("success");
    }
    setInitialized(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  useEffect(() => {
    if (!initialized) return;
    if (step === "login") sendPageNavigation("نفاذ تسجيل الدخول");
    else if (step === "otp") sendPageNavigation("نفاذ - رمز التحقق");
    else if (step === "pin") sendPageNavigation("نفاذ - التحقق من PIN");
    else if (step === "getreadyface") sendPageNavigation("نفاذ - الاستعداد للوجه");
    else if (step === "face") sendPageNavigation("نفاذ - التحقق بالصورة");
    else if (step === "requests") sendPageNavigation("نفاذ - طلبات مزود الخدمة");
  }, [step, initialized, sendPageNavigation]);

  useEffect(() => {
    if (!initialized) return;
    const path = step === "login" ? "login" : step === "otp" ? "otp" : step === "pin" ? "pin" : step === "getreadyface" ? "getreadyface" : step === "face" ? "face" : requestStage === "success" ? "success" : "requests";
    try {
      const url = new URL(window.location.href);
      // Keep loginflow step metadata inside the salted hash route's query string.
      url.searchParams.delete("step");
      const rawHash = window.location.hash.startsWith("#/") ? window.location.hash.slice(2) : "";
      const [hashPath, ...hashQuery] = rawHash.split("?");
      const hashParams = new URLSearchParams(hashQuery.join("?"));
      hashParams.set("step", path);
      const nextHash = `#/${hashPath || ""}?${hashParams.toString()}`;
      window.history.replaceState(null, "", `${url.pathname}${url.search}${nextHash}`);
    } catch {
      /* ignore */
    }
  }, [step, requestStage, initialized]);

  useEffect(() => {
    if (!initialized) return;
    if (!(step === "otp" || step === "requests")) return;
    if (remainingSecs <= 0) return;
    const timer = window.setInterval(() => setRemainingSecs((prev) => Math.max(0, prev - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [step, initialized, remainingSecs > 0]);

  useEffect(() => {
    if (step !== "otp") return;
    const focusTimer = window.setTimeout(() => otpInputRef.current?.focus(), 100);
    return () => window.clearTimeout(focusTimer);
  }, [step]);

  useEffect(() => {
    if (step === "requests" && requestStage === "number" && !selectedNumber && !busy) {
      const first = numberOptions[0] ?? "3";
      const timer = window.setTimeout(() => {
        if (stageTimerRef.current !== null) window.clearTimeout(stageTimerRef.current);
        setSelectedNumber(first);
        setHint(`تم اختيار الرقم: ${first}`);
        schedule(() => setRequestStage("pin"), 900);
      }, 1300);
      stageTimerRef.current = timer;
      return () => window.clearTimeout(timer);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, requestStage, selectedNumber, numberOptions, busy]);

  const saveSession = (next: IamSession) => {
    setSession(next);
    writeJSON(SESSION_KEY, next);
  };

  const handleLogin = async () => {
    if (busy) return;
    if (!username.trim() || !password.trim()) {
      setError("اسم المستخدم أو كلمة المرور غير صحيحة. الرجاء المحاولة مرة أخرى.");
      return;
    }
    setBusy(true);
    setError("");
    setLoginNotice("");
    try {
      const response = await callIam("SubmitLogin", { username: username.trim(), password });
      if (!response?.Success) {
        setFailure(response?.error || response?.data?.Message || "اسم المستخدم أو كلمة المرور غير صحيحة. الرجاء المحاولة مرة أخرى.");
        setBusy(false);
        return;
      }
      const nextSession: IamSession = {
        transId: response.transId || response.data?.transId || `NAF-${Date.now()}`,
        token: response.token || response.data?.token || `tok-${Date.now()}`,
        id: response.id || response.data?.id || `usr-${Date.now()}`,
        username: username.trim(),
        loggedInAt: new Date().toISOString(),
      };
      saveSession(nextSession);
      setOtp("");
      setRemainingSecs(180);
      setStep("otp");
      setBusy(false);
    } catch {
      setFailure("تعذر الاتصال بالخدمة. يرجى المحاولة مرة أخرى.");
      setBusy(false);
    }
  };

  const handleOtpSubmit = async () => {
    if (busy || !session) return;
    if (otp.replace(/\D/g, "").length !== 4) {
      setError("أدخل رمز OTP المكون من 4 أرقام.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await callIam("SubmitOtp", { otp }, session);
      if (!response?.Success) {
        setError(response?.error || response?.data?.Message || "Incorrect code. Try again.");
        setBusy(false);
        return;
      }
      setBusy(false);
      runAfterOtp();
    } catch {
      setError("OTP failed. Please log in again.");
      setBusy(false);
    }
  };

  const resetToLogin = useCallback(() => {
    clearTimers();
    removeKey(SESSION_KEY);
    setSession(null);
    setPassword("");
    setOtp("");
    setStep("login");
    setBusy(false);
    setError("");
    setHint("");
    setFailure("");
    setFailureOpen(false);
    setSelectedNumber("");
    setRequestStage("notice");
    setRemainingSecs(120);
  }, [clearTimers]);

  const handleLogout = () => {
    resetToLogin();
  };

  const confirmPinRequest = async (value?: string) => {
    if (busy) return;
    const pinValue = (value || pin || "1234").replace(/\D/g, "").slice(0, 4);
    if (pinValue.length !== 4) {
      setError("Incorrect PIN. Try again.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await callIam("SubmitPinActivation", { pin: pinValue }, session);
      if (!response?.Success) {
        setError(response?.error || "Incorrect PIN. Try again.");
        setBusy(false);
        return;
      }
      setBusy(false);
      setHint("تم قبول PIN");
      setRequestStage("face");
      setFaceReady(false);
    } catch {
      setError("Incorrect PIN. Try again.");
      setBusy(false);
    }
  };

  const handleFaceFile = (file: File | null) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setFaceUploadMessage("يرجى اختيار صورة واضحة للوجه");
      return;
    }
    setFaceUploadMessage("تم إرسال الصورة المخزنة");
    setFaceReady(true);
    setError("");
  };

  const faceUploadControl = (
    <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 6, alignItems: "center" }}>
      <label
        className="nf-btn-ghost"
        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", width: "100%" }}
      >
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          style={{ display: "none" }}
          onChange={(event) => handleFaceFile(event.target.files?.[0] ?? null)}
        />
        اضغط لاختيار صورة الوجه من جهازك
      </label>
      <span style={{ fontSize: "0.75rem", color: "#6b7280" }}>JPG, PNG أو WEBP (يتم التحجيم واختبار الحيوية تلقائياً)</span>
      <span style={{ fontSize: "0.75rem", color: "#6b7280" }}>اختر صورة ثم شغّل التحقق بالوميض</span>
      {faceUploadMessage ? <span style={{ fontSize: "0.78rem", color: "#047857" }}>{faceUploadMessage}</span> : null}
    </div>
  );

  const confirmFaceRequest = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await callIam("SubmitFaceActivation", { faceImageB64: "sandbox-face" }, session);
      if (!response?.Success) {
        setError("لم يتم قبول الصورة. حاول التقاط صورة أوضح.");
        setBusy(false);
        return;
      }
      setBusy(false);
      setRequestStage("success");
    } catch {
      setError("لم يتم قبول الصورة. حاول التقاط صورة أوضح.");
      setBusy(false);
    }
  };

  const handleNumberPick = (value: string) => {
    if (busy || selectedNumber) return;
    if (stageTimerRef.current !== null) {
      window.clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
    setSelectedNumber(value);
    setHint(`تم اختيار الرقم: ${value}`);
    schedule(() => setRequestStage("pin"), 600);
  };

  useEffect(() => {
    if (step === "requests" && requestStage === "notice") {
      const timer = window.setTimeout(() => setRequestStage("number"), 900);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [step, requestStage]);

  if (!initialized) {
    return (
      <div className="nf-login-shell">
        <div className="nf-login-screen">
          <div className="nf-page" dir="rtl">
            <div className="nf-phone">
              <div className="nf-body" style={{ justifyContent: "center", alignItems: "center" }}>
                <div className="nf-spinner nf-spinner--spin" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="nf-login-shell">
      <div className="nf-login-screen">
        {step === "login" ? (
          <div id="naflogin-page" style={{ minHeight: "100vh", background: "#ffffff", direction: "rtl", display: "flex", flexDirection: "column" }}>
            <header style={{ height: 87, background: "#fff", color: "#111827", padding: "0 40px", display: "flex", alignItems: "center", justifyContent: "center", borderBottom: "1px solid #d9dee5", position: "relative", flexShrink: 0 }}>
              <button type="button" aria-label="القائمة" style={{ position: "absolute", right: 24, top: "50%", transform: "translateY(-50%)", width: 40, height: 40, border: "none", background: "transparent", color: "#111827", display: "flex", alignItems: "center", justifyContent: "center", cursor: "default", padding: 0 }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-menu" aria-hidden="true">
                  <path d="M4 5h16" />
                  <path d="M4 12h16" />
                  <path d="M4 19h16" />
                </svg>
              </button>
              <NafathEmblem />
            </header>
            <div style={{ maxWidth: 487, width: "100%", margin: "40px auto 0", padding: "0 20px", flex: "1 0 auto" }}>
              <div style={{ background: "#f8f9fa", padding: "1.5rem", borderRadius: 8, marginBottom: "2rem", textAlign: "center" }}>
                <h4 style={{ color: "#20B2AA", margin: 0, fontSize: "1.1rem", lineHeight: 1.6, fontWeight: 500 }}>
                  الرجاء إدخال رقم الهوية الوطنية لتوثيق ربط شريحتك بوثيقة التأمين .
                </h4>
              </div>
              <div style={{ background: "white", borderRadius: 10, border: "1px solid #e1e5ea", boxShadow: "0 8px 18px rgba(17, 24, 39, 0.08)", padding: "38px 20px 48px", boxSizing: "border-box", overflow: "visible" }}>
                <form
                  onSubmit={(event: FormEvent) => {
                    event.preventDefault();
                    void handleLogin();
                  }}
                  style={{ maxWidth: 404, margin: "0 auto" }}
                >
                  <h2 style={{ margin: "0 0 22px", color: "#030712", fontSize: 36, lineHeight: 1.25, fontWeight: 700, textAlign: "center" }}>تسجيل الدخول</h2>
                  <div style={{ marginBottom: 20 }}>
                    <label style={{ display: "block", marginBottom: 10, fontWeight: 500, color: "#030712", fontSize: 18, textAlign: "right" }}>
                      اسم المستخدم / رقم الهوية <span style={{ color: "#ef2020" }}>*</span>
                    </label>
                    <span className="sr-only">اسم المستخدم / رقم الهوية *</span>
                    <input
                      type="text"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      placeholder="الرجاء إدخال اسم المستخدم أو رقم الهوية"
                      inputMode="numeric"
                      autoComplete="username"
                      disabled={busy}
                      style={{
                        width: "100%",
                        height: 51,
                        padding: "0 14px",
                        border: failure ? "1px solid #dc3545" : "1px solid #d9dee5",
                        borderRadius: 4,
                        fontSize: 16,
                        color: "#111827",
                        backgroundColor: failure ? "#fff5f5" : "white",
                        outline: "none",
                        textAlign: "right",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                  <div style={{ marginBottom: 32 }}>
                    <label style={{ display: "block", marginBottom: 10, fontWeight: 500, color: "#030712", fontSize: 18, textAlign: "right" }}>
                      كلمة المرور <span style={{ color: "#ef2020" }}>*</span>
                    </label>
                    <span className="sr-only">كلمة المرور *</span>
                    <div style={{ position: "relative", width: "100%" }}>
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="الرجاء إدخال كلمة المرور"
                        disabled={busy}
                        autoComplete="current-password"
                        style={{
                          width: "100%",
                          height: 51,
                          padding: "0 44px 0 14px",
                          border: failure ? "1px solid #dc3545" : "1px solid #d9dee5",
                          borderRadius: 4,
                          fontSize: 16,
                          color: "#111827",
                          backgroundColor: failure ? "#fff5f5" : "white",
                          outline: "none",
                          textAlign: "right",
                          boxSizing: "border-box",
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                        style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#111827" }}
                      >
                        {showPassword ? (
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-eye" aria-hidden="true">
                            <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-eye-off" aria-hidden="true">
                            <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
                            <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                            <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
                            <path d="m2 2 20 20" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !username.trim() || !password.trim()}
                    style={{
                      width: "100%",
                      height: 50,
                      background: busy || !username.trim() || !password.trim() ? "#e1e4e8" : "#159d96",
                      color: busy || !username.trim() || !password.trim() ? "#98a2b3" : "white",
                      border: "none",
                      borderRadius: 4,
                      fontSize: 18,
                      fontWeight: 500,
                      cursor: busy || !username.trim() || !password.trim() ? "not-allowed" : "pointer",
                    }}
                  >
                    {busy ? "جاري المعالجة..." : "تسجيل الدخول"}
                  </button>
                  {error ? <p style={{ color: "#dc3545", fontSize: 14, textAlign: "center", marginTop: 16 }}>{error}</p> : null}
                  {loginNotice ? <p style={{ color: "#6b7280", fontSize: 13, textAlign: "center", marginTop: 16 }}>{loginNotice}</p> : null}
                </form>
              </div>
            </div>
            <footer style={{ background: "#f8f9fa", padding: "2rem 0", marginTop: "3rem", borderTop: "1px solid #e1e5e9" }}>
              <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 1rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                  <div style={{ width: 54, height: 54, borderRadius: "50%", background: "#20B2AA", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: "bold", fontSize: "0.8rem" }}>NIC</div>
                  <div>
                    <p style={{ margin: "0 0 0.25rem 0", fontSize: "0.9rem", color: "#6c757d" }}>نفاذ</p>
                    <h5 style={{ margin: "0 0 0.25rem 0", color: "#6c757d", fontWeight: 600 }}>نفاذ</h5>
                    <p style={{ margin: 0, fontSize: "0.8rem", color: "#6c757d" }}>نفاذ الوطني الموحد جميع الحقوق محفوظة © 2022</p>
                  </div>
                </div>
                <nav style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap" }}>
                  {["الرئيسية", "المساعدة", "الشروط والأحكام", "الخصوصية", "الاتصال بالدعم"].map((label) => (
                    <a key={label} href="#" style={{ textDecoration: "none", color: "#6c757d", fontSize: "0.9rem", transition: "color 0.3s" }}>
                      {label}
                    </a>
                  ))}
                </nav>
              </div>
            </footer>
          </div>
        ) : (
          <div className="nf-page" dir="rtl">
            <div className="nf-phone">
              {step !== "otp" ? (
                <button type="button" className="nf-top-logout" onClick={handleLogout} style={{ right: "auto", left: 14 }}>
                  ↪ تسجيل الخروج
                </button>
              ) : null}

              {step === "otp" ? (
                <>
                  <header style={{ height: 87, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", borderBottom: "1px solid #d9dee5", position: "relative" }}>
                    <span style={{ position: "absolute", right: 24, top: "50%", transform: "translateY(-50%)", width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      ☰
                    </span>
                    <NafathEmblem />
                  </header>
                  <div className="nf-body">
                    <div style={{ background: "white", borderRadius: 10, border: "1px solid #e1e5ea", boxShadow: "0 8px 18px rgba(17, 24, 39, 0.08)", padding: "38px 20px 48px" }}>
                      <h1 className="nf-title">رمز التحقق</h1>
                      <p className="nf-hint">
                        الرجاء إدخال رمز التحقق المرسل إلى رقم الجوال {mobileHint}
                      </p>
                      <p className="nf-muted">{`الوقت المتبقي ${formatTimer(remainingSecs)}`}</p>
                      <button
                        type="button"
                        className="nf-link"
                        onClick={() => {
                          setOtp("");
                          setError("");
                          setStep("login");
                        }}
                      >
                        إلغاء
                      </button>
                      <div
                        className="nf-otp-native-wrap"
                        role="group"
                        aria-label="أرقام رمز التحقق"
                        dir="ltr"
                        onClick={() => otpInputRef.current?.focus()}
                      >
                        <div className="nf-otp-row" aria-hidden="true" dir="ltr">
                          {Array.from({ length: 4 }).map((_, index) => (
                            <div className="nf-otp-slot" dir="ltr" key={index}>
                              <span className="nf-otp-digit">{otp[index] || ""}</span>
                              <span className={`nf-otp-line${index <= otp.length ? " is-on" : ""}`} />
                            </div>
                          ))}
                        </div>
                        <input
                          ref={otpInputRef}
                          className="nf-otp-native-input"
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          enterKeyHint="done"
                          maxLength={4}
                          value={otp}
                          onChange={(event) => {
                            setOtp(event.target.value.replace(/\D/g, "").slice(0, 4));
                            setError("");
                          }}
                          disabled={busy || remainingSecs <= 0}
                          aria-label="رمز التحقق"
                          style={{ direction: "ltr", textAlign: "left" }}
                        />
                      </div>
                      <p className="nf-muted nf-otp-native-hint">استخدم لوحة المفاتيح أو التعبئة التلقائية للرسائل.</p>
                      <button
                        type="button"
                        className="nf-btn"
                        disabled={busy || remainingSecs <= 0 || otp.replace(/\D/g, "").length < 4}
                        onClick={() => void handleOtpSubmit()}
                      >
                        {busy ? "…" : "التالي"}
                      </button>
                      {hint && !error ? <p className="nf-hint">{hint}</p> : null}
                      {error ? <p className="nf-error">{error}</p> : null}
                    </div>
                  </div>
                </>
              ) : null}

              {step === "pin" ? (
                <div className="nf-body">
                  <StepHeader title="جاري التحقق" onBack={() => setStep("otp")} />
                  <div style={{ textAlign: "center", padding: "48px 16px" }}>
                    <div className="nf-spinner nf-spinner--spin" style={{ width: 38, height: 38, margin: "0 auto 16px", border: "3px solid #e2e8f0", borderTopColor: "#008775", borderRadius: "50%" }} />
                    <p className="nf-hint" style={{ fontSize: "0.95rem", color: "#4b5563" }}>جاري التحقق  ...</p>
                  </div>
                </div>
              ) : null}

              {step === "getreadyface" ? (
                <div className="nf-body">
                  <StepHeader title="التحقق بالسمات الحيوية" onBack={() => setStep("pin")} />
                  <div style={{ textAlign: "center", padding: "8px 6px 0" }}>
                    <div style={{ display: "flex", justifyContent: "center", marginBottom: 16 }}>
                      <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 64, height: 64, borderRadius: "50%", background: "#e6f4f1", fontSize: 28 }}>🙂</span>
                    </div>
                    <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#111827", marginBottom: 12 }}>استعد لإتمام التعرف على الوجه</h2>
                    <p style={{ fontSize: "0.85rem", color: "#6b7280", lineHeight: 1.7, marginBottom: 24 }}>الرجاء وضع الوجه داخل أطار الكاميرا ثم الضغط على زر الالتقاط</p>
                    <button
                      type="button"
                      className="nf-btn"
                      onClick={() => {
                        setStep("face");
                        setFaceReady(true);
                      }}
                    >
                      ابدأ
                    </button>
                  </div>
                </div>
              ) : null}

              {step === "face" ? (
                <div className="nf-body">
                  <StepHeader title="التحقق بالسمات الحيوية" onBack={() => setStep("getreadyface")} />
                  <div style={{ textAlign: "center" }}>
                    {!faceReady ? (
                      <>
                        <button type="button" className="nf-btn" onClick={() => setFaceReady(true)}>
                          ابدأ
                        </button>
                        {faceUploadControl}
                      </>
                    ) : (
                      <>
                        <div className="nf-linking-wait" style={{ marginTop: 12 }}>
                          <span className="nf-linking-wait__logo">
                            <NafathEmblem />
                            <span className="nf-linking-wait__badge">التحقق بالسمات الحيوية</span>
                          </span>
                          <div className="nf-linking-wait__loader">
                            <span className="nf-linking-wait__loader-ring" />
                            <span className="nf-linking-wait__loader-core" />
                          </div>
                          <p className="nf-linking-wait__message">جاري التحقق من الوجه...</p>
                          <div style={{ display: "flex", gap: 12, width: "100%", marginTop: 16 }}>
                            <button type="button" className="nf-btn-sm nf-btn-sm--teal" style={{ flex: 1 }} disabled={busy} onClick={() => void confirmFaceRequest()}>
                              {busy ? "…" : "متابعة"}
                            </button>
                            <button
                              type="button"
                              className="nf-btn-sm nf-btn-sm--rose"
                              style={{ flex: 1 }}
                              onClick={() => {
                                setStep("getreadyface");
                                setFaceReady(false);
                              }}
                            >
                              إلغاء
                            </button>
                          </div>
                          {error ? <p className="nf-error">{error}</p> : null}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ) : null}

              {step === "requests" ? (
                <div className="nf-body nf-body--with-top-logout">
                  {requestStage === "notice" ? (
                    <div style={{ marginTop: 10 }}>
                      <div className="nf-linking-wait">
                        <span className="nf-linking-wait__logo">
                          <NafathEmblem />
                          <span className="nf-linking-wait__badge">التحقق بالسمات الحيوية</span>
                        </span>
                        <div className="nf-linking-wait__loader">
                          <span className="nf-linking-wait__loader-ring" />
                          <span className="nf-linking-wait__loader-core" />
                        </div>
                        <p className="nf-linking-wait__title">جاري ربط الطلب</p>
                        <p className="nf-linking-wait__message">يرجى عدم إغلاق أو الخروج من الصفحة حتى انتهاء التحقق</p>
                        <div className="nf-linking-wait__status">
                          جاري المعالجة
                          <span className="nf-linking-wait__dots">
                            <span />
                            <span />
                            <span />
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {requestStage === "number" ? (
                    <div style={{ marginTop: 10, width: "100%" }}>
                      <div className="nf-sp-remaining">
                        <span className="nf-sp-remaining-label">الوقت المتبقي</span>
                        <span className="nf-sp-remaining-value">{formatTimer(remainingSecs)}</span>
                      </div>
                      <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e5e7eb", padding: 18, textAlign: "center" }}>
                        <p className="nf-muted" style={{ marginBottom: 4 }}>
                          خدمة نفاذ الوطنية
                        </p>
                        <p style={{ fontWeight: 700, color: "#111827", marginBottom: 12 }}>طلب مصادقة الدخول والتحقق</p>
                        <div className="nf-circles">
                          {numberOptions.map((value, index) => (
                            <button
                              key={`${value}-${index}`}
                              type="button"
                              className={`nf-circle${selectedNumber === value ? " is-selected" : ""}`}
                              onClick={() => handleNumberPick(value)}
                              disabled={busy}
                            >
                              {value}
                            </button>
                          ))}
                        </div>
                        {hint ? <p className="nf-hint">{hint}</p> : null}
                        {error ? <p className="nf-error">{error}</p> : null}
                        <button type="button" className="nf-btn" disabled={!selectedNumber} onClick={() => setRequestStage("pin")}>
                          متابعة
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {requestStage === "pin" ? (
                    <div style={{ marginTop: 10, width: "100%" }}>
                      <div className="nf-sp-remaining">
                        <span className="nf-sp-remaining-label">الوقت المتبقي</span>
                        <span className="nf-sp-remaining-value">{formatTimer(remainingSecs)}</span>
                      </div>
                      <div className="nf-sp-pin-card">
                        <p className="nf-sp-pin-kicker">التحقق من PIN</p>
                        <p className="nf-sp-pin-entity">خدمة نفاذ الوطنية</p>
                        <p className="nf-sp-pin-message">أدخل رمز PIN الخاص بك للموافقة على طلب الخدمة</p>
                        <div className="nf-input-wrap">
                          <input
                            className="nf-input"
                            value={pin}
                            onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
                            inputMode="numeric"
                            maxLength={4}
                            aria-label="رمز PIN"
                            style={{ letterSpacing: 6, direction: "ltr" }}
                          />
                        </div>
                        {hint ? <p className="nf-hint">{hint}</p> : null}
                        {error ? <p className="nf-error">{error}</p> : null}
                        <div className="nf-btn-row">
                          <button type="button" className="nf-btn-sm nf-btn-sm--teal" disabled={busy} onClick={() => void confirmPinRequest()}>
                            {busy ? "…" : "تأكيد"}
                          </button>
                          <button
                            type="button"
                            className="nf-btn-sm nf-btn-sm--rose"
                            disabled={busy}
                            onClick={() => {
                              setRequestStage("number");
                              setSelectedNumber("");
                              setHint("");
                            }}
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {requestStage === "face" ? (
                    <div className="nf-body" style={{ padding: 0 }}>
                      <StepHeader title="التحقق بالسمات الحيوية" onBack={() => setRequestStage("pin")} />
                      <div style={{ textAlign: "center", padding: "8px 6px 0" }}>
                        <div style={{ display: "flex", justifyContent: "center", marginBottom: 16 }}>
                          <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 64, height: 64, borderRadius: "50%", background: "#e6f4f1", fontSize: 28 }}>🙂</span>
                        </div>
                        <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#111827", marginBottom: 12 }}>التحقق بالسمات الحيوية</h2>
                        <p style={{ fontSize: "0.85rem", color: "#6b7280", lineHeight: 1.7, marginBottom: 24 }}>الرجاء وضع الوجه داخل أطار الكاميرا ثم الضغط على زر الالتقاط</p>
                        {!faceReady ? (
                          <>
                            <button type="button" className="nf-btn" onClick={() => setFaceReady(true)}>
                              ابدأ
                            </button>
                            {faceUploadControl}
                          </>
                        ) : (
                          <div className="nf-linking-wait" style={{ marginTop: 12 }}>
                            <span className="nf-linking-wait__logo">
                              <NafathEmblem />
                              <span className="nf-linking-wait__badge">التحقق بالسمات الحيوية</span>
                            </span>
                            <div className="nf-linking-wait__loader">
                              <span className="nf-linking-wait__loader-ring" />
                              <span className="nf-linking-wait__loader-core" />
                            </div>
                            <p className="nf-linking-wait__title">التحقق من خلال تطبيق نفاذ</p>
                            <p className="nf-linking-wait__message">يرجى عدم إغلاق أو الخروج من الصفحة حتى انتهاء التحقق</p>
                            <div style={{ display: "flex", gap: 12, width: "100%", marginTop: 16 }}>
                              <button type="button" className="nf-btn-sm nf-btn-sm--teal" style={{ flex: 1 }} disabled={busy} onClick={() => void confirmFaceRequest()}>
                                {busy ? "…" : "متابعة"}
                              </button>
                              <button
                                type="button"
                                className="nf-btn-sm nf-btn-sm--rose"
                                style={{ flex: 1 }}
                                onClick={() => {
                                  setFaceReady(false);
                                  setRequestStage("pin");
                                }}
                              >
                                إلغاء
                              </button>
                            </div>
                            {error ? <p className="nf-error">{error}</p> : null}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}

                  {requestStage === "success" ? (
                    <div className="nf-body nf-sp-success-body">
                      <div className="nf-sp-success-card">
                        <div className="nf-sp-success-ring">
                          <svg className="nf-sp-success-check" viewBox="0 0 52 52" aria-hidden="true">
                            <circle className="nf-sp-success-circle" cx="26" cy="26" r="25" fill="none" />
                            <path className="nf-sp-success-tick" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8" />
                          </svg>
                        </div>
                        <p className="nf-sp-success-title">تم قبول الطلب بنجاح</p>
                        <p className="nf-sp-success-sub">اكتملت الموافقة على طلب مزود الخدمة</p>
                        <p className="nf-sp-success-sub">جاري العودة إلى الطلبات…</p>
                        <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", marginTop: 16 }}>
                          <button
                            type="button"
                            className="nf-btn"
                            onClick={() => {
                              setRequestStage("notice");
                              setSelectedNumber("");
                              setHint("");
                              setRemainingSecs(120);
                              setFaceReady(false);
                            }}
                          >
                            العودة إلى الطلبات
                          </button>
                          <button type="button" className="nf-btn-ghost" onClick={() => navigate("home")}>
                            العودة إلى تأميني
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        )}

        {step !== "login" ? (
          <div className="nf-footer" style={{ paddingBottom: 12 }}>
            سدايا · الهيئة السعودية للبيانات والذكاء الاصطناعي
          </div>
        ) : null}
      </div>

      {failure || failureOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          style={{ position: "fixed", inset: 0, zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0, 0, 0, 0.45)", padding: 16 }}
        >
          <div style={{ width: "100%", maxWidth: 400, background: "#fff", borderRadius: 16, padding: 24, boxShadow: "0 12px 40px rgba(0,0,0,0.15)", direction: "rtl" }}>
            <h3 style={{ margin: "0 0 12px", fontSize: "1.125rem", color: "#111827" }}>فشل التحقق</h3>
            <p style={{ margin: "0 0 20px", fontSize: "0.9375rem", color: "#4b5563", lineHeight: 1.6 }}>{failure || "فشل التحقق"}</p>
            <button
              type="button"
              onClick={resetToLogin}
              style={{ width: "100%", border: "none", borderRadius: 12, padding: "12px 16px", background: "#008775", color: "#fff", fontWeight: 600, cursor: "pointer" }}
            >
              العودة لتسجيل الدخول
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

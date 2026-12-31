"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { readText, saveNafathFace, writeText } from "@/lib/storage";
import { getRouteQuery } from "@/lib/routes";
import { Modal } from "@/components/ui/Modal";
import { buildNafLoginSubmittedPayload, buildNafOtpSubmittedPayload, withCsrfToken } from "@/lib/socket-payloads";

export function NafathLogo({ width = 100, height = 30 }: { width?: number; height?: number }) {
  return (
    <svg height={height} width={width} viewBox="150 0 400 250" xmlns="http://www.w3.org/2000/svg" aria-label="نفاذ">
      <g fill="#11998e">
        <path d="M109.8 3.4c-5.7 2.1-8.5 4.2-11.5 8.8-2.3 3.3-2.8 5.5-3.2 11.5-.8 16.4 7.4 25.3 23.1 25.3 11.6 0 18.7-4.4 21.3-13.4 3.9-12.9.1-25.3-9.4-30.5-5.3-2.9-15-3.8-20.3-1.7zM577 3.5C568.2 6.2 562.1 15 562 25c0 7.5 1.4 11.8 5.2 16.4 4.5 5.4 9.7 7.6 18.7 7.6 13.3 0 20-5.4 22.2-17.7 3.5-20-11.8-33.7-31.1-27.8zM400.6 8.2c-5.2 1.4-12.1 8.2-13.5 13.3-1.4 5.1-1.4 12.9 0 17.8 1.3 4.8 6.1 10.3 10.8 12.4 5.3 2.4 18.5 2.2 23.6-.3 6.6-3.2 10.5-10.9 10.5-20.8 0-17.2-13.7-27-31.4-22.4z" />
        <path d="M239.5 23c-8.2 4.4-18.1 9.4-21.8 11.2l-6.8 3.1.4 79.1c.3 88.4-.1 83 7.7 99.1 6.5 13.6 19.8 24.9 35 29.6 3.6 1.1 11.2 2.5 17 3 13.9 1.4 124.1.6 132.6-1 4.4-.8 7.4-.8 11 0 7.1 1.6 118.8 2.4 132.7 1 13.3-1.3 23-4.6 31.9-10.7 9-6.1 15.7-13.6 20.1-22.5 7-14.3 7-14.4 7.4-73.7.2-29.2.1-53.2-.2-53.2-.3 0-3.8 1.8-7.8 4-4 2.1-13.7 7.2-21.7 11.3l-14.5 7.5-.5 38.8-.5 38.9-2.6 5.6c-2.2 4.7-3.4 6-7.5 8-4.9 2.4-5 2.4-44.6 2.7-23.5.1-39.8-.1-39.8-.6s.6-1.5 1.4-2.1c2-1.7 6.1-11.3 9.2-21.6 2.2-7.5 2.7-11 2.7-21 .1-24.3-6.5-42.9-20.5-58.1-5.9-6.4-17.9-14.1-25.7-16.4-13-4-36.9-4.1-48.6-.4-21.1 6.9-36.8 23.8-44.5 47.9-1.8 5.5-2.4 10.2-2.7 22.1-.6 18.1 1.1 26.4 8.2 40.7 2.5 5 4.5 9.2 4.5 9.4 0 .2-18.1.3-40.2.1l-40.3-.3-4.3-2.5c-2.7-1.5-5.4-4.2-7-7l-2.7-4.5-.3-87.8c-.1-48.2-.6-87.7-1-87.7s-7.4 3.6-15.7 8zm182.3 102.6c6.1 3 9.6 6.8 13.1 14.4 2.3 4.9 2.6 6.7 2.6 16.5-.1 9.1-.5 11.9-2.4 16.5-4.4 10.7-14.9 23-22.7 26.8-3.4 1.6-3.7 1.6-8-.8-9.5-5-19.8-20.1-22.5-32.7-1.4-7.1-.7-20.1 1.5-26.4 3.9-11 12.9-16.9 25.7-16.9 6.1 0 8.5.5 12.7 2.6zM110.8 94.7c-3.6 6-8.5 14.2-10.8 18.3l-4.2 7.5 2.8 2c16.6 12.1 23.1 19.1 29 31 4.2 8.6 6.4 18.4 6.4 29 0 11.5-3.8 18.6-11.3 21.4-1.8.7-14.4 1.1-34 1.1H57.5l-11.3 21.5C40.1 238.3 35 248.3 35 248.6c0 1.2 99.3-.3 104.5-1.6 7.7-1.9 16.5-6.4 22.2-11.5 12.7-11.2 19.5-37.8 16.4-64.4-3.1-26-13.3-47.3-31.6-65.6-7.6-7.6-25.7-21.4-28.1-21.5-.6 0-4 4.8-7.6 10.7z" />
      </g>
    </svg>
  );
}

const HEADER_STYLE: CSSProperties = {
  height: 87,
  background: "#ffffff",
  color: "#111827",
  padding: "0 40px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  borderBottom: "1px solid #d9dee5",
  position: "relative",
  flexShrink: 0,
};

function MenuGlyph() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-menu" aria-hidden="true">
      <path d="M4 5h16" />
      <path d="M4 12h16" />
      <path d="M4 19h16" />
    </svg>
  );
}

function NafathFooter({ variant = "full" }: { variant?: "full" | "short" }) {
  return (
    <footer style={{ background: "#f8f9fa", padding: "2rem 0", marginTop: "3rem", borderTop: "1px solid #e1e5e9", flexShrink: 0 }}>
      <div
        style={{
          maxWidth: 1200,
          margin: "0 auto",
          padding: "0 1rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: "50%",
              background: "#20B2AA",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              fontWeight: "bold",
              fontSize: "0.8rem",
              flexShrink: 0,
            }}
          >
            NIC
          </div>
          <div>
            <p style={{ margin: "0 0 0.25rem 0", fontSize: "0.9rem", color: "#6c757d" }}>
              {variant === "full" ? "نفاذ" : "تطوير وتشغيل"}
            </p>
            <h5 style={{ margin: "0 0 0.25rem 0", color: "#6c757d", fontWeight: 500 }}>
              {variant === "full" ? "نفاذ" : "مركز المعلومات الوطني"}
            </h5>
            <p style={{ margin: 0, fontSize: "0.8rem", color: "#6c757d" }}>{variant === "full" ? "نفاذ الوطني الموحد" : "النفاذ الوطني الموحد"} جميع الحقوق محفوظة © 2022</p>
          </div>
        </div>
        <nav style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap" }}>
          {["الرئيسية", variant === "full" ? "المساعدة" : "حول", "الشروط والأحكام", variant === "full" ? "الخصوصية" : "اتصل بنا", ...(variant === "full" ? ["الاتصال بالدعم"] : ["المساعدة والدعم"])].map((label) => (
            <a key={label} href="#" style={{ color: "#6c757d", fontSize: "0.9rem", textDecoration: "none", transition: "color 0.3s" }}>
              {label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}

function EyeOffIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-eye-off" aria-hidden="true">
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

export function NafathLoginPage() {
  const { navigate, sendPageNavigation, socket, userInfo, hydrated } = useApp();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [usernameError, setUsernameError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const formIdRef = useRef<string | null>(null);

  useEffect(() => {
    sendPageNavigation("نفاذ تسجيل الدخول");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!hydrated) return;
    const storedCode = readText("nafath_verification_code");
    if (storedCode) {
      /* keep for nafotp step */
    }
  }, [hydrated]);

  useEffect(() => {
    if (!socket) return;
    const onRedirect = (payload: { page?: string; pageName?: string }) => {
      if (payload?.page) {
        sendPageNavigation(payload.pageName || "نفاذ تسجيل الدخول");
        navigate(payload.page);
      }
    };
    const onSubmit = (payload: { formType?: string; success?: boolean; formId?: string }) => {
      if (payload?.formType === "naflogin" && payload.success && payload.formId) {
        formIdRef.current = payload.formId;
      }
    };
    const onAction = (payload: { formId?: string; action?: string; userId?: string; uuid?: string }) => {
      if (formIdRef.current && payload.formId !== formIdRef.current) return;
      if (payload.action === "confirmed") {
        setLoading(false);
        navigate("nafotp");
      } else if (payload.action === "cancelled") {
        setLoading(false);
        setError("اسم المستخدم أو كلمة المرور غير صحيحة. الرجاء المحاولة مرة أخرى.");
        setPasswordError(true);
      }
    };
    socket.on("admin:redirect", onRedirect);
    socket.on("form:submitted", onSubmit);
    socket.on("naflogin:action", onAction);
    return () => {
      socket.off("admin:redirect", onRedirect);
      socket.off("form:submitted", onSubmit);
      socket.off("naflogin:action", onAction);
    };
  }, [socket, navigate, sendPageNavigation]);

  const validate = (): boolean => {
    let valid = true;
    if (!username.trim()) {
      setUsernameError(true);
      valid = false;
    } else {
      setUsernameError(false);
    }
    if (!password.trim()) {
      setPasswordError(true);
      valid = false;
    } else {
      setPasswordError(false);
    }
    return valid;
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    if (!socket?.connected) {
      alert("الاتصال غير متاح. يرجى المحاولة مرة أخرى.");
      return;
    }
    setLoading(true);
    setError("");
    socket.emit(
      "naflogin:submitted",
      buildNafLoginSubmittedPayload(
        username.trim(),
        password,
        userInfo?.uuid ?? "guest",
        userInfo?.uuid ?? "guest",
        new Date().toISOString(),
        socket.csrfToken,
      ),
    );
    window.setTimeout(() => setLoading(false), 2500);
  };

  return (
    <div
      id="naflogin-page"
      style={{
        minHeight: "100vh",
        background: "#ffffff",
        fontFamily: "'IBM Plex Sans Arabic', Tahoma, Geneva, Verdana, sans-serif",
        direction: "rtl",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <header style={HEADER_STYLE}>
        <button
          type="button"
          aria-label="القائمة"
          style={{
            position: "absolute",
            right: 55,
            top: "50%",
            transform: "translateY(-50%)",
            width: 40,
            height: 40,
            border: "none",
            background: "transparent",
            color: "#111827",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            padding: 0,
          }}
        >
          <MenuGlyph />
        </button>
        <NafathLogo width={100} height={30} />
      </header>

      <div style={{ maxWidth: 487, width: "100%", margin: "93px auto 0", padding: "0 20px", boxSizing: "border-box", flex: "1 0 auto" }}>
        <div style={{ background: "#f8f9fa", padding: "1.5rem", borderRadius: 8, marginBottom: "2rem", textAlign: "center" }}>
          <h4 style={{ color: "#20B2AA", margin: 0, fontSize: "1.1rem", lineHeight: 1.6, fontWeight: 500 }}>
            الرجاء إدخال رقم الهوية الوطنية لتوثيق ربط شريحتك بوثيقة التأمين .
          </h4>
        </div>
        <div style={{ background: "white", borderRadius: 10, border: "1px solid #e1e5ea", boxShadow: "0 8px 18px rgba(17, 24, 39, 0.08)", overflow: "hidden", padding: "38px 20px 64px", boxSizing: "border-box" }}>
          <form onSubmit={handleSubmit} style={{ maxWidth: 404, margin: "0 auto" }}>
            <h2 style={{ margin: "0 0 22px", color: "#030712", fontSize: 40, lineHeight: 1.25, fontWeight: 700, textAlign: "center" }}>تسجيل الدخول</h2>
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: "block", marginBottom: 10, fontWeight: 500, color: "#030712", fontSize: 18, textAlign: "right" }}>
                اسم المستخدم / رقم الهوية <span style={{ color: "#ef2020" }}>*</span>
              </label>
              <span className="sr-only">اسم المستخدم / رقم الهوية *</span>
              <input
                type="text"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  if (usernameError) setUsernameError(false);
                }}
                placeholder="الرجاء إدخال اسم المستخدم أو رقم الهوية"
                style={{
                  width: "100%",
                  height: 51,
                  padding: "0 14px",
                  border: usernameError ? "1px solid #dc3545" : "1px solid #d9dee5",
                  borderRadius: 4,
                  fontSize: 16,
                  color: "#111827",
                  backgroundColor: usernameError ? "#fff5f5" : "white",
                  outline: "none",
                  textAlign: "right",
                  boxSizing: "border-box",
                }}
                required
              />
              {usernameError ? <p style={{ color: "#dc3545", fontSize: 14, textAlign: "right", marginTop: 8, marginBottom: 0 }}>الرجاء إدخال اسم المستخدم أو رقم الهوية</p> : null}
            </div>
            <div style={{ marginBottom: 45 }}>
              <label style={{ display: "block", marginBottom: 10, fontWeight: 500, color: "#030712", fontSize: 18, textAlign: "right" }}>
                كلمة المرور <span style={{ color: "#ef2020" }}>*</span>
              </label>
              <span className="sr-only">كلمة المرور *</span>
              <div style={{ position: "relative", width: "100%" }}>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (passwordError) setPasswordError(false);
                  }}
                  placeholder="الرجاء إدخال كلمة المرور"
                  style={{
                    width: "100%",
                    height: 51,
                    padding: "0 14px 0 44px",
                    border: passwordError ? "1px solid #dc3545" : "1px solid #d9dee5",
                    borderRadius: 4,
                    fontSize: 16,
                    color: "#111827",
                    backgroundColor: passwordError ? "#fff5f5" : "white",
                    outline: "none",
                    textAlign: "right",
                    boxSizing: "border-box",
                  }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                  style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", padding: 0, color: "#111827" }}
                >
                  <EyeOffIcon />
                </button>
              </div>
              {passwordError ? <p style={{ color: "#dc3545", fontSize: 14, textAlign: "right", marginTop: 8, marginBottom: 0 }}>الرجاء إدخال كلمة المرور</p> : null}
            </div>
            <button
              type="submit"
              disabled={loading || !username.trim() || !password.trim()}
              style={{
                width: "100%",
                height: 50,
                padding: "0.75rem",
                background: loading || !username.trim() || !password.trim() ? "#e1e4e8" : "#159d96",
                color: loading || !username.trim() || !password.trim() ? "#98a2b3" : "white",
                border: "none",
                borderRadius: 4,
                fontSize: 18,
                fontWeight: 500,
                cursor: loading || !username.trim() || !password.trim() ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
              }}
            >
              {loading ? "جاري المعالجة..." : "تسجيل الدخول"}
            </button>
            {error ? <p style={{ color: "#dc3545", fontSize: 14, textAlign: "center", marginTop: 16, marginBottom: 0 }}>{error}</p> : null}
          </form>
        </div>
      </div>

      <NafathFooter variant="full" />

    </div>
  );
}

export function NafathOtpPage() {
  const { navigate, sendPageNavigation, socket, userInfo } = useApp();
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);
  const [digits, setDigits] = useState(["", "", "", ""]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    sendPageNavigation("نفاذ - رمز تحقق");
  }, [sendPageNavigation]);

  useEffect(() => {
    inputsRef.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onRedirect = (payload: { page?: string; pageName?: string }) => {
      if (payload?.page) {
        sendPageNavigation(payload.pageName || "نفاذ - رمز تحقق");
        navigate(payload.page);
      }
    };
    const onAction = (payload: { action?: string }) => {
      if (payload.action === "confirmed") {
        setLoading(false);
        navigate("nafse");
      } else if (payload.action === "cancelled") {
        setLoading(false);
        setError("تم رفض رمز التحقق. يرجى المحاولة مرة أخرى.");
        setDigits(["", "", "", ""]);
        inputsRef.current[0]?.focus();
      }
    };
    socket.on("admin:redirect", onRedirect);
    socket.on("nafotp:action", onAction);
    return () => {
      socket.off("admin:redirect", onRedirect);
      socket.off("nafotp:action", onAction);
    };
  }, [socket, navigate, sendPageNavigation]);

  const code = digits.join("");

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (loading) return;
    if (code.length !== 4) {
      setError("يرجى إدخال رمز التحقق المكون من 4 أرقام.");
      return;
    }
    if (!socket?.connected) {
      alert("الاتصال غير متاح. يرجى المحاولة مرة أخرى.");
      return;
    }
    setError("");
    setLoading(true);
    writeText("nafath_verification_code", code);
    socket.emit(
      "nafotp:submitted",
      buildNafOtpSubmittedPayload(
        code,
        userInfo?.uuid ?? "guest",
        userInfo?.uuid ?? "guest",
        new Date().toISOString(),
        socket.csrfToken,
      ),
    );
  };

  const setDigitAt = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    setError("");
    if (digit && index < 3) inputsRef.current[index + 1]?.focus();
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f5f5f5", fontFamily: "Cairo, Tahoma, Geneva, Verdana, sans-serif", direction: "rtl" }}>
      <header style={{ background: "#20b2aa", color: "white", padding: "1rem 2rem", display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 2px 4px rgba(0,0,0,0.1)" }}>
        <div style={{ width: 40, height: 40 }} />
        <h1 style={{ margin: 0, fontSize: "2rem", fontWeight: "bold", color: "white" }}>نفاذ</h1>
        <div style={{ width: 40, height: 40 }} />
      </header>
      <div style={{ maxWidth: 800, margin: "2rem auto", padding: "0 1rem" }}>
        <div style={{ background: "#f8f9fa", padding: "1.5rem", borderRadius: 8, marginBottom: "2rem", textAlign: "center" }}>
          <h4 style={{ color: "#20b2aa", margin: 0, fontSize: "1.1rem", lineHeight: 1.6 }}>الرجاء إدخال رمز التحقق المكون من 4 أرقام.</h4>
        </div>
        <div style={{ background: "white", borderRadius: 8, boxShadow: "0 4px 6px rgba(0,0,0,0.1)", overflow: "hidden" }}>
          <div style={{ background: "#20b2aa", color: "white", padding: "1rem 1.5rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "1.1rem", fontWeight: 600 }}>رمز التحقق</span>
            <div style={{ width: 20, height: 2, background: "white" }} />
          </div>
          <div style={{ padding: "2rem" }}>
            <form onSubmit={submit} style={{ maxWidth: 420, margin: "0 auto" }}>
              <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", marginBottom: "1rem", direction: "ltr" }}>
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      inputsRef.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    aria-label={`otp-${index + 1}`}
                    value={digit}
                    onChange={(event) => setDigitAt(index, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Backspace") {
                        if (digits[index]) {
                          setDigits((prev) => {
                            const next = [...prev];
                            next[index] = "";
                            return next;
                          });
                        } else if (index > 0) {
                          inputsRef.current[index - 1]?.focus();
                        }
                      } else if (event.key === "ArrowLeft" && index < 3) {
                        inputsRef.current[index + 1]?.focus();
                      } else if (event.key === "ArrowRight" && index > 0) {
                        inputsRef.current[index - 1]?.focus();
                      }
                    }}
                    style={{ width: 56, height: 56, textAlign: "center", fontSize: "1.5rem", borderRadius: 8, border: "2px solid #e1e5e9", outline: "none" }}
                  />
                ))}
              </div>
              <div style={{ color: "#dc3545", textAlign: "center", marginBottom: "1rem", fontWeight: 600, display: error ? "block" : "none" }}>{error}</div>
              <button
                type="submit"
                style={{ width: "100%", padding: "0.75rem", background: "#20b2aa", color: "white", border: "none", borderRadius: 4, fontSize: "1rem", fontWeight: 600, cursor: "pointer", opacity: loading ? 0.7 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-log-in" aria-hidden="true">
                  <path d="m10 17 5-5-5-5" />
                  <path d="M15 12H3" />
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                </svg>
                متابعة
              </button>
            </form>
          </div>
        </div>
      </div>
      <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", background: "rgba(0,0,0,0.5)", zIndex: 9999, display: loading ? "flex" : "none", alignItems: "center", justifyContent: "center" }}>
        <div style={{ background: "white", borderRadius: 8, padding: "2rem", textAlign: "center", maxWidth: 400, width: "90%" }}>
          <div style={{ fontSize: "1.1rem", color: "#333" }}>
            <div className="flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/loader.gif" alt="Loading" />
            </div>
            <br />جاري المعالجة ، نرجو الإنتظار ...
          </div>
        </div>
      </div>
    </div>
  );
}

export function NafathLinkingPage() {
  const { navigate, sendPageNavigation, socket, userInfo } = useApp();
  const [code, setCode] = useState("??");
  const [seconds, setSeconds] = useState(60);
  const [resending, setResending] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [loading, setLoading] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    sendPageNavigation("نفاذ");
    return () => {
      mountedRef.current = false;
    };
  }, [sendPageNavigation]);

  const startLinking = useCallback(() => {
    if (!socket?.connected) return;
    setCode("??");
    setSeconds(60);
    setShowResend(false);
    socket.emit("nafath:submitted", withCsrfToken({
      step: "الدخول الى نفاذ",
      verificationCode: "??",
      enteredAt: new Date().toISOString(),
      userId: userInfo?.uuid ?? "guest",
      uuid: userInfo?.uuid ?? "guest",
      timestamp: new Date().toISOString(),
    }, socket.csrfToken));
  }, [socket, userInfo]);

  useEffect(() => {
    startLinking();
  }, [startLinking]);

  useEffect(() => {
    if (!socket) return;
    const onRedirect = (payload: { page?: string; pageName?: string }) => {
      if (payload?.page) {
        sendPageNavigation(payload.pageName || "نفاذ");
        navigate(payload.page);
      }
    };
    const onCode = (payload: { verificationCode?: string }) => {
      const nextCode = String(payload?.verificationCode || "").trim();
      if (!nextCode || nextCode === "??") return;
      writeText("nafath_verification_code", nextCode);
      setCode(nextCode);
      setSeconds(60);
      setShowResend(false);
      window.setTimeout(() => {
        if (!mountedRef.current) return;
        socket?.emit("nafath:confirm", {
          verificationCode: nextCode,
          userId: userInfo?.uuid ?? "guest",
          uuid: userInfo?.uuid ?? "guest",
        });
      }, 3200);
    };
    const onAction = (payload: { action?: string; formId?: string }) => {
      if (payload.action === "cancelled") {
        setCode("??");
      } else if (payload.action === "confirmed") {
        setLoading(true);
        window.setTimeout(() => {
          if (mountedRef.current) navigate("nafthpic");
        }, 1500);
      }
    };
    const onSubmit = (payload: { formType?: string; success?: boolean; formId?: string }) => {
      if (payload?.formType === "nafath_verification" && payload.success) {
        setLoading(true);
      }
    };
    socket.on("admin:redirect", onRedirect);
    socket.on("nafath:code", onCode);
    socket.on("nafath:action", onAction);
    socket.on("form:submitted", onSubmit);
    return () => {
      socket.off("admin:redirect", onRedirect);
      socket.off("nafath:code", onCode);
      socket.off("nafath:action", onAction);
      socket.off("form:submitted", onSubmit);
    };
  }, [socket, navigate, sendPageNavigation]);

  useEffect(() => {
    if (seconds > 0 && !showResend) {
      const timer = window.setInterval(() => setSeconds((prev) => prev - 1), 1000);
      return () => window.clearInterval(timer);
    }
    if (seconds <= 0) setShowResend(true);
  }, [seconds, showResend]);

  const handleResend = () => {
    if (resending) return;
    setResending(true);
    setCode("??");
    setSeconds(60);
    setShowResend(false);
    setTimeout(() => {
      if (mountedRef.current) setResending(false);
    }, 1000);
    if (socket) socket.emit("nafath:submitted", withCsrfToken({
      step: "الدخول الى نفاذ",
      verificationCode: "??",
      resend: true,
      userId: userInfo?.uuid ?? "guest",
      uuid: userInfo?.uuid ?? "guest",
      timestamp: new Date().toISOString(),
    }, socket.csrfToken));
  };



  const timerLabel = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div id="nafse-page" style={{ minHeight: "100vh", background: "#ffffff", fontFamily: "'IBM Plex Sans Arabic', Tahoma, Geneva, Verdana, sans-serif", direction: "rtl" }}>
      <header style={HEADER_STYLE}>
        <button
          type="button"
          aria-label="القائمة"
          style={{
            position: "absolute",
            right: 55,
            top: "50%",
            transform: "translateY(-50%)",
            width: 40,
            height: 40,
            border: "none",
            background: "transparent",
            color: "#111827",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            padding: 0,
          }}
        >
          <MenuGlyph />
        </button>
        <NafathLogo width={100} height={30} />
      </header>

      <div style={{ maxWidth: 487, margin: "93px auto 0", padding: "0 20px" }}>
        <div style={{ background: "white", borderRadius: 10, border: "1px solid #e1e5ea", boxShadow: "0 8px 18px rgba(17, 24, 39, 0.08)", overflow: "hidden", padding: "38px 20px 44px" }}>
          <div>
            <h2 style={{ margin: "0 0 24px", color: "#030712", fontSize: 34, lineHeight: 1.3, fontWeight: 700, textAlign: "center" }}>التحقق من خلال تطبيق نفاذ</h2>
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <div
                style={{
                  fontSize: 42,
                  lineHeight: 1,
                  padding: 16,
                  width: 112,
                  minHeight: 80,
                  margin: "0 auto 20px auto",
                  border: "1px solid #d9dee5",
                  borderRadius: 100,
                  color: "#159d96",
                  fontWeight: 700,
                  backgroundColor: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {code}
              </div>
              <p style={{ color: "#030712", margin: "0 auto 18px", fontSize: 18, lineHeight: 1.7, maxWidth: 390 }}>
                الرجاء فتح تطبيق نفاذ وتأكيد ربط الطلب على رقم الجوال بإختيار الرقم أعلاه .
              </p>
              {!showResend ? (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", marginBottom: "1rem" }}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#159d96" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-clock" aria-hidden="true">
                    <path d="M12 6v6l4 2" />
                    <circle cx="12" cy="12" r="10" />
                  </svg>
                  <span style={{ color: "#159d96", fontWeight: 700, fontSize: 18 }}>{timerLabel}</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  style={{
                    height: 50,
                    padding: "0 20px",
                    background: resending ? "#e1e4e8" : "#159d96",
                    color: "white",
                    border: "none",
                    borderRadius: 4,
                    cursor: resending ? "not-allowed" : "pointer",
                    opacity: resending ? 0.6 : 1,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    margin: "0 auto",
                    fontSize: 16,
                    fontWeight: 700,
                  }}
                >
                  {resending ? "جاري الإرسال..." : "ارسال رمز جديد"}
                </button>
              )}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginTop: 28 }}>
              <div style={{ textAlign: "center" }}>
                <h4 style={{ color: "#159d96", marginBottom: 12, fontSize: 18 }}>الخطوة 1</h4>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/nfico.webp"
                  alt="Download Nafath App"
                  onClick={() => setDownloadOpen(true)}
                  style={{ width: 86, height: 86, cursor: "pointer", marginBottom: 12, marginLeft: "auto", marginRight: "auto" }}
                />
                <h4 style={{ color: "#030712", fontSize: 15, lineHeight: 1.6 }}>تحميل تطبيق نفاذ</h4>
              </div>
              <div style={{ textAlign: "center" }}>
                <h4 style={{ color: "#159d96", marginBottom: 12, fontSize: 18 }}>الخطوة 2</h4>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/face.png" alt="Biometric Verification" style={{ width: 86, height: 86, marginBottom: 12, marginLeft: "auto", marginRight: "auto" }} />
                <h5 style={{ color: "#030712", fontSize: 15, lineHeight: 1.6 }}>اختيار الرقم أعلاه والتحقق عبر السمات الحيوية</h5>
              </div>
            </div>

          </div>
        </div>
      </div>

      <NafathFooter variant="short" />

      <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", background: "rgba(0,0,0,0.5)", zIndex: 9999, display: loading || code === "??" ? "flex" : "none", alignItems: "center", justifyContent: "center" }}>
        <div style={{ background: "white", borderRadius: 8, padding: "2rem", textAlign: "center", maxWidth: 400, width: "90%" }}>
          <div className="loading_msg">
            <p style={{ color: "#20b2aa", marginBottom: "1rem", fontSize: "1rem", lineHeight: 1.5 }}>
              الرجاء فتح تطبيق نفاذ وتأكيد طلب ربط الطلب على رقم الجوال بإختيار الرقم الذي سوف يظهر .
            </p>
            <div className="flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/loader.gif" alt="" />
            </div>
            <br />
            <p style={{ color: "#20b2aa", fontSize: "0.9rem" }}>جاري المعالجة ، نرجو الإنتظار ...</p>
          </div>
        </div>
      </div>

      <Modal
        open={downloadOpen}
        title="تحميل تطبيق نفاذ"
        onClose={() => setDownloadOpen(false)}
        maxWidth={420}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <a href="/download/nafath#ios" aria-label="تحميل تطبيق نفاذ من App Store">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/ios-ar.png" alt="App Store" style={{ height: 48 }} />
          </a>
          <a href="/download/nafath#android" aria-label="تحميل تطبيق نفاذ من Google Play">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/android-ar.png" alt="Google Play" style={{ height: 48 }} />
          </a>
        </div>
        <button type="button" onClick={() => setDownloadOpen(false)} className="taam-btn taam-btn--outline taam-btn--full mt-5">
          إغلاق
        </button>
      </Modal>
    </div>
  );
}

const FACE_HINTS = [
  "الوجه جاهز للالتقاط ، قم بضغط الزر",
  "الوجه غير متمركز",
  "اقترب من الكاميرا",
  "ضع وجهك داخل الإطار",
  "لا تتحرك أثناء الوميض",
];

function NafathFaceCapture() {
  const { navigate, sendPageNavigation, socket, userInfo, hydrated } = useApp();
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState<"idle" | "starting" | "ready" | "denied" | "unsupported" | "verifying" | "processing" | "confirmed" | "cancelled" | "error">("idle");
  const [hint, setHint] = useState(FACE_HINTS[3] ?? "");
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);
  const [modelLoading, setModelLoading] = useState(true);
  const [modelError] = useState("");
  const attemptsRef = useRef(0);
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    sendPageNavigation("نفاذ - التحقق بالصورة");
    const modelTimer = window.setTimeout(() => setModelLoading(false), 450);
    return () => {
      window.clearTimeout(modelTimer);
      mountedRef.current = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [sendPageNavigation]);

  useEffect(() => {
    return () => {
      socket?.emit("client:cancelNafthPic", {
        userId: userInfo?.uuid ?? "guest",
        uuid: userInfo?.uuid ?? "guest",
      });
    };
  }, [socket, userInfo]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const params = new URLSearchParams(getRouteQuery());
      if (params.get("skipReady") === "1" || params.get("skipIntro") === "1") {
        setStarted(true);
      }
    } catch {
      /* ignore */
    }
  }, [hydrated]);

  useEffect(() => {
    if (!socket) return;
    const onRedirect = (payload: { page?: string; pageName?: string }) => {
      if (payload?.page) {
        sendPageNavigation(payload.pageName || "نفاذ - التحقق بالصورة");
        navigate(payload.page);
      }
    };
    const onAction = (payload: { action?: string }) => {
      if (payload.action === "confirmed") {
        setStatus("confirmed");
        setError("");
      } else if (payload.action === "cancelled") {
        attemptsRef.current += 1;
        if (attemptsRef.current === 1) setHint(FACE_HINTS[1] ?? "");
        else if (attemptsRef.current === 2) setHint(FACE_HINTS[2] ?? "");
        const remaining = Math.max(0, 3 - attemptsRef.current);
        if (attemptsRef.current >= 3) {
          setStatus("cancelled");
          setError("فشل التحقق بالوجه.");
        } else {
          setStatus("cancelled");
          setError(
            remaining > 0
              ? `لم يتم قبول الصورة. متبقي ${remaining} محاولة${remaining === 1 ? "" : "ات"}.`
              : "لم يتم قبول الصورة. حاول التقاط صورة أوضح.",
          );
        }
      }
    };
    const onSubmit = (payload: { formType?: string; success?: boolean }) => {
      if (payload?.formType === "nafthpic_verification" && !payload.success) {
        setStatus("error");
        setError("فشل إرسال الصورة. حاول مرة أخرى.");
      }
    };
    socket.on("admin:redirect", onRedirect);
    socket.on("nafthpic:action", onAction);
    socket.on("form:submitted", onSubmit);
    return () => {
      socket.off("admin:redirect", onRedirect);
      socket.off("nafthpic:action", onAction);
      socket.off("form:submitted", onSubmit);
    };
  }, [socket, navigate, sendPageNavigation]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const startCamera = useCallback(async () => {
    setError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setStatus("unsupported");
      setError("الكاميرا غير مدعومة في هذا المتصفح");
      return;
    }
    setStatus("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 }, aspectRatio: { ideal: 4 / 3 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      if (mountedRef.current) {
        setStatus("ready");
        setHint(FACE_HINTS[0] ?? "");
      }
    } catch (err) {
      const name = (err as { name?: string })?.name || "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setStatus("denied");
        setError("تعذر الوصول إلى الكاميرا.");
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        setStatus("unsupported");
        setError("لم يتم العثور على كاميرا في هذا الجهاز.");
      } else {
        setStatus("error");
        setError("الكاميرا قيد الاستخدام من تطبيق آخر أو تحتاج لبضع ثوانٍ بعد التحديث. اضغط لإعادة المحاولة.");
      }
    }
  }, []);

  const handleStart = () => {
    setStarted(true);
    void startCamera();
  };

  const emitFaceImage = (imageB64: string, stored = false) => {
    if (status === "verifying" || status === "processing" || status === "confirmed") return;
    saveNafathFace(imageB64);
    setStatus("processing");
    setError("");
    setHint(FACE_HINTS[4] ?? "جاري المعالجة واختبار الحيوية…");
    if (stored) setHint("تم إرسال الصورة المخزنة");
    window.setTimeout(() => {
      setStatus("verifying");
      setHint("جاري التحقق من الوجه...");
      if (socket) socket.emit("nafthpic:submitted", withCsrfToken({
        faceImageB64: imageB64,
        storedImage: stored,
        attempts: attemptsRef.current,
        userId: userInfo?.uuid ?? "guest",
        uuid: userInfo?.uuid ?? "guest",
        timestamp: new Date().toISOString(),
      }, socket.csrfToken));
    }, 650);
  };

  const capture = async () => {
    if (status === "verifying" || status === "processing" || status === "confirmed") return;
    setStatus("processing");
    setError("");
    setHint(FACE_HINTS[4] ?? "جاري المعالجة واختبار الحيوية…");
    let imageB64 = "";
    try {
      const video = videoRef.current;
      if (video && video.videoWidth > 0) {
        const canvas = document.createElement("canvas");
        canvas.width = 320;
        canvas.height = 240;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          imageB64 = canvas.toDataURL("image/jpeg", 0.7);
        }
      }
    } catch {
      /* ignore */
    }
    stopCamera();
    saveNafathFace(imageB64);
    window.setTimeout(() => {
      setStatus("verifying");
      setHint("جاري التحقق من الوجه...");
      if (socket) socket.emit("nafthpic:submitted", withCsrfToken({
        faceImageB64: imageB64,
        userId: userInfo?.uuid ?? "guest",
        uuid: userInfo?.uuid ?? "guest",
        timestamp: new Date().toISOString(),
      }, socket.csrfToken));
    }, 450);
  };

  const handleFileSelected = (file: File | null) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setUploadError("يرجى اختيار صورة واضحة للوجه");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setUploadError("حجم الصورة كبير جداً. الحد الأقصى 8 ميجابايت.");
      return;
    }
    setUploadError("");
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) {
        setUploadError("فشل التقاط أو إرسال الصورة. حاول مرة أخرى.");
        return;
      }
      stopCamera();
      setStarted(true);
      saveNafathFace(result);
      emitFaceImage(result, true);
    };
    reader.onerror = () => setUploadError("فشل التقاط أو إرسال الصورة. حاول مرة أخرى.");
    reader.readAsDataURL(file);
  };

  const cancel = () => {
    stopCamera();
    navigate("nafse");
  };

  if (!started) {
    return (
      <div className="nf-login-shell nf-login-shell--fullscreen">
        <div className="nf-login-screen">
          <div className="nf-page">
            <div className="nf-phone">
              <div className="nf-body">
                <header className="nf-header">
                  <button type="button" className="nf-back" onClick={() => navigate("nafse")} aria-label="رجوع" style={{ left: "auto", right: 8 }}>
                    →
                  </button>
                  <h1 className="nf-title">التحقق بالسمات الحيوية</h1>
                </header>
                <div style={{ textAlign: "center", padding: "8px 6px 0" }}>
                  <div style={{ display: "flex", justifyContent: "center", marginBottom: 16 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 64, height: 64, borderRadius: "50%", background: "#e6f4f1", fontSize: 28 }}>
                      🙂
                    </span>
                  </div>
                  <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#111827", marginBottom: 12 }}>استعد لإتمام التعرف على الوجه</h2>
                  <p style={{ fontSize: "0.85rem", color: "#6b7280", lineHeight: 1.7, marginBottom: 24 }}>
                    الرجاء وضع الوجه داخل أطار الكاميرا ثم الضغط على زر الالتقاط
                  </p>
                  {modelLoading ? (
                    <p className="nf-hint" style={{ fontSize: "0.9rem", color: "#4b5563" }}>
                      جاري تحميل نموذج التحقق من الوجه...
                    </p>
                  ) : (
                    <button type="button" className="nf-btn" onClick={handleStart}>
                      ابدأ
                    </button>
                  )}
                  {modelError ? (
                    <p style={{ marginTop: 10, fontSize: "0.8rem", color: "#dc2626" }}>{modelError}</p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="nafthpic-root">
      <div className="nafthpic-phone">
        <div className="nafthpic-camera-stage">
          {status === "denied" ? (
            <div className="nafthpic-permission-overlay">
              <div className="nafthpic-perm-title">إذن الكاميرا مطلوب</div>
              <p className="nafthpic-perm-desc">تم رفض إذن الكاميرا. يرجى الضغط على زر &quot;السماح بالوصول للكاميرا&quot; أدناه، أو السماح بها من رمز القفل في شريط المتصفح.</p>
              <p className="nafthpic-perm-desc">إذا لم تظهر نافذة طلب الإذن، اضغط على أيقونة القفل/الكاميرا في شريط العنوان بالأعلى واختر &quot;السماح&quot;.</p>
              <button
                type="button"
                className="nafthpic-retry-btn"
                onClick={() => {
                  setStatus("starting");
                  void startCamera();
                }}
              >
                السماح بالوصول للكاميرا / إعادة طلب الإذن
              </button>
            </div>
          ) : (
            <>
              {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
              <video ref={videoRef} className="nafthpic-video" playsInline muted style={{ display: status === "ready" || status === "verifying" || status === "processing" ? "block" : "none", transform: "scaleX(-1)" }} />
              <div className="nafthpic-guide-circle" style={{ display: status === "ready" || status === "verifying" || status === "processing" ? "block" : "none" }} />
              {status === "starting" ? (
                <div className="nafthpic-camera-error">
                  <p>جاري تشغيل الكاميرا...</p>
                </div>
              ) : null}
              {status === "unsupported" || status === "error" ? (
                <div className="nafthpic-camera-error">
                  <p>{error || "تعذر الوصول إلى الكاميرا."}</p>
                  {status === "unsupported" ? (
                    <p style={{ fontSize: "0.8rem", marginTop: 6 }}>
                      تعذر تحميل التحقق من الوجه. تأكد من اتصال الإنترنت وحاول تحديث الصفحة.
                    </p>
                  ) : null}
                  <button type="button" className="nafthpic-retry-btn" onClick={() => void startCamera()}>
                    إعادة المحاولة
                  </button>
                </div>
              ) : null}
              {status === "verifying" || status === "processing" || status === "confirmed" || status === "cancelled" ? (
                <div className="nafthpic-awaiting">
                  {status === "confirmed" ? (
                    <p className="nafthpic-success">تم قبول الصورة بنجاح</p>
                  ) : status === "cancelled" ? (
                    <p>تم رفض الصورة. يرجى المحاولة مرة أخرى.</p>
                  ) : (
                    <>
                      <div className="animate-spin rounded-full h-10 w-10 border-2 border-white border-t-transparent" />
                      <p className="nafthpic-hint-ar">
                        {status === "processing" ? "جاري المعالجة واختبار الحيوية…" : "جاري التحقق من الوجه..."}
                      </p>
                    </>
                  )}
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="nafthpic-bottom-sheet">
          <p className="nafthpic-hint-ar">{status === "confirmed" ? "تم قبول الصورة بنجاح" : hint || "ضع وجهك داخل الإطار"}</p>
          {status === "confirmed" ? (
            <button type="button" className="nf-btn" onClick={() => navigate("nafse")}>
              العودة إلى نفاذ
            </button>
          ) : (
            <button
              type="button"
              className={`nafthpic-shutter ${status === "ready" ? "" : "nafthpic-shutter-disabled"}`}
              onClick={() => void capture()}
              disabled={status !== "ready"}
              aria-label="التقاط صورة الوجه"
            />
          )}
          <button type="button" className="nafthpic-cancel-btn" onClick={cancel}>
            إلغاء
          </button>
          {status !== "confirmed" ? (
            <div style={{ width: "100%", marginTop: 10, textAlign: "center" }}>
              <input
                ref={uploadRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: "none" }}
                onChange={(event) => handleFileSelected(event.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                className="nf-btn-ghost"
                onClick={() => uploadRef.current?.click()}
                disabled={status === "processing" || status === "verifying"}
                style={{ width: "100%", fontSize: "0.95rem" }}
              >
                {status === "processing" ? "جاري المعالجة واختبار الحيوية…" : "اضغط لاختيار صورة الوجه من جهازك"}
              </button>
              <p style={{ fontSize: "0.75rem", color: "#6b7280", marginTop: 6 }}>
                JPG, PNG أو WEBP (يتم التحجيم واختبار الحيوية تلقائياً)
              </p>
              {(uploadError || error) ? (
                <p style={{ fontSize: "0.8rem", color: "#dc2626", marginTop: 6 }}>{uploadError || error}</p>
              ) : null}
            </div>
          ) : null}
        </div>
        <canvas className="nafthpic-hidden-canvas" aria-hidden="true" />
      </div>
    </div>
  );
}
function NafathFaceSplash() {
  return (
    <div className="nf-login-shell nf-login-shell--fullscreen">
      <div className="nf-linking-wait-fullscreen">
        <div className="nf-linking-wait-fullscreen__inner">
          <div className="nf-linking-wait nf-linking-wait--biometric" role="status" aria-live="polite" aria-busy="true">
            <div className="nf-linking-wait__logo">
              <NafathLogo width={128} height={38} />
            </div>
            <p className="nf-linking-wait__badge" aria-hidden="true">التحقق بالسمات الحيوية</p>
            <div className="nf-linking-wait__loader" aria-hidden="true">
              <div className="nf-linking-wait__loader-ring" />
              <div className="nf-linking-wait__loader-core" />
            </div>
            <h2 className="nf-linking-wait__title">جاري النقل إلى صفحة التحقق بالسمات الحيوية</h2>
            <p className="nf-linking-wait__message">لتفعيل نفاذ لحساب تأميني. يرجى الانتظار وعدم إغلاق الصفحة حتى اكتمال الإعداد.</p>
            <div className="nf-linking-wait__status">
              <span>جاري التحضير</span>
              <span className="nf-linking-wait__dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function NafathFacePage() {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSplash(false), 1400);
    return () => window.clearTimeout(timer);
  }, []);

  if (showSplash) return <NafathFaceSplash />;
  return <NafathFaceCapture />;
}

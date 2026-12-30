"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <main style={{ fontFamily: "Tahoma, sans-serif", padding: "4rem 1rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>حدث خطأ غير متوقع</h1>
          <p style={{ marginTop: "0.75rem", color: "#475569" }}>يرجى إعادة تحميل الصفحة.</p>
          {error?.digest ? <p style={{ marginTop: "0.5rem", fontSize: "0.75rem", color: "#94a3b8" }}>Reference: {error.digest}</p> : null}
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: "1.5rem", padding: "0.65rem 1.25rem", borderRadius: "0.75rem", background: "#0088eb", color: "#fff", fontWeight: 700 }}
          >
            إعادة المحاولة
          </button>
        </main>
      </body>
    </html>
  );
}

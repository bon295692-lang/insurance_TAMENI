"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useApp } from "@/components/providers/AppProvider";
import {
  getOrderSummary,
  saveInvoiceSnapshot,
  type OrderSummary,
} from "@/lib/app-data";
import { BANK_TRANSFER_DETAILS } from "@/lib/mock-data";
import { STORAGE_KEYS, readJSON, writeJSON, writeText } from "@/lib/storage";
import { AlertTriangleIcon, CheckIcon, CloseIcon, CopyIcon, UploadIcon } from "@/components/ui/Icons";

interface UploadedReceipt {
  fileName: string;
  dataUrl: string;
  size: number;
  type: string;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export function BankTransferPage() {
  const { navigate, sendPageNavigation, sendPaymentUpdate, socket, userInfo, hydrated, showToast } = useApp();
  const [order, setOrder] = useState<OrderSummary | null>(null);
  const [checked, setChecked] = useState(false);
  const [details, setDetails] = useState(BANK_TRANSFER_DETAILS);
  const [copied, setCopied] = useState(false);
  const [receipt, setReceipt] = useState<UploadedReceipt | null>(null);
  const [receiptError, setReceiptError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showNotice, setShowNotice] = useState(true);
  const [showFailure, setShowFailure] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const processingRef = useRef(false);

  useEffect(() => {
    sendPageNavigation("التحويل البنكي");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!hydrated) return;
    const summary = getOrderSummary();
    if (!summary) {
      navigate("pay", { replace: true });
      return;
    }
    setOrder(summary);
    if (!summary.isHealthFlow) {
      saveInvoiceSnapshot({ ...(JSON.parse(JSON.stringify(summary)) as Record<string, unknown>) });
    }
    try {
      const stored = readJSON<Partial<typeof BANK_TRANSFER_DETAILS> | null>(STORAGE_KEYS.bankTransferDetails, null);
      if (stored?.bankName && stored.iban) {
        setDetails({
          bankName: stored.bankName,
          accountName: stored.accountName || BANK_TRANSFER_DETAILS.accountName,
          iban: stored.iban,
          accountNumber: stored.accountNumber || BANK_TRANSFER_DETAILS.accountNumber,
          swiftCode: stored.swiftCode || BANK_TRANSFER_DETAILS.swiftCode,
        });
      } else {
        writeJSON(STORAGE_KEYS.bankTransferDetails, BANK_TRANSFER_DETAILS);
      }
    } catch {
      /* ignore */
    }
    setChecked(true);
  }, [hydrated, navigate]);

  useEffect(() => {
    if (!socket) return;
    const onPaymentAction = (payload: { action?: string }) => {
      if (!payload || typeof payload !== "object") return;
      if (payload.action === "confirmed") {
        processingRef.current = false;
        setSubmitting(false);
        try {
          writeText(STORAGE_KEYS.finalPaymentAmount, JSON.stringify(Number((order?.totalPrice ?? 0).toFixed(2))));
          writeText(STORAGE_KEYS.finalPaymentMethod, "bank_transfer");
        } catch {
          /* ignore */
        }
        window.setTimeout(() => navigate("otp"), 1000);
      } else if (payload.action === "cancelled") {
        processingRef.current = false;
        setSubmitting(false);
        setShowFailure(true);
      }
    };
    socket.on("payment:action", onPaymentAction);
    return () => socket.off("payment:action", onPaymentAction);
  }, [socket, navigate, order]);

  useEffect(() => {
    return () => {
      if (processingRef.current) {
        socket.emit("client:cancelPayment", { userId: userInfo?.uuid ?? "guest", uuid: userInfo?.uuid ?? "guest" });
      }
    };
  }, [socket, userInfo]);

  const copyIban = async () => {
    try {
      await navigator.clipboard.writeText(details.iban);
      setCopied(true);
      showToast("تم النسخ", "success");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const area = document.createElement("textarea");
      area.value = details.iban;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        showToast("تم النسخ", "success");
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        /* ignore */
      }
      document.body.removeChild(area);
    }
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setReceiptError("");
    const file = event.target.files?.[0];
    if (!file) {
      setReceipt(null);
      return;
    }
    const validate = (): string => {
      if (!file.type.startsWith("image/")) return "الرجاء رفع صورة فقط";
      if (file.size > MAX_FILE_BYTES) return "حجم الصورة كبير جداً. الرجاء رفع صورة أصغر";
      if (!["image/jpeg", "image/png", "image/webp", "image/gif", "image/jpg"].includes(file.type)) return "صيغة الصورة غير مدعومة";
      return "";
    };
    const message = validate();
    if (message) {
      setReceiptError(message);
      setReceipt(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (!dataUrl.startsWith("data:image/")) {
        setReceiptError("تعذر معالجة الصورة، حاول مرة أخرى");
        return;
      }
      setReceipt({ fileName: file.name, dataUrl, size: file.size, type: file.type });
    };
    reader.onerror = () => setReceiptError("تعذر معالجة الصورة، حاول مرة أخرى");
    reader.readAsDataURL(file);
  };

  const handleSubmit = () => {
    if (processingRef.current || !order) return;
    if (!receipt) {
      setReceiptError("رجوع");
      setReceiptError("الرجاء رفع إيصال التحويل");
      return;
    }
    const receiptKey = `${receipt.fileName}:${receipt.size}:${order.totalPrice.toFixed(2)}`;
    const used = readJSON<string[]>("taam_used_receipts", []);
    if (used.includes(receiptKey)) {
      setReceiptError("تم رفض هذا النموذج مسبقًا. لا يمكن إعادة إرسال نفس الإيصال.");
      return;
    }
    if (!socket.connected) {
      setReceiptError("انقطع الاتصال. يرجى تحديث الصفحة والمحاولة مرة أخرى.");
      return;
    }
    writeJSON("taam_used_receipts", [...used, receiptKey]);
    processingRef.current = true;
    setSubmitting(true);
    setReceiptError("");
    sendPaymentUpdate({
      type: "payment_form_submitted",
      formData: {
        paymentMethod: "bank_transfer",
        amount: Number(order.totalPrice.toFixed(2)),
        orderType: order.isHealthFlow ? "health" : "motor",
        cardholderName: order.companyName,
        receipt: {
          fileName: receipt.fileName,
          dataUrl: receipt.dataUrl,
          size: receipt.size,
        },
        ...(order.isHealthFlow && order.healthQuote
          ? {
              orderMeta: {
                quoteId: order.healthQuote.id || null,
                companyName: order.healthQuote.companyName || null,
                productTitle: order.healthQuote.productTitle || null,
              },
            }
          : {}),
      },
      timestamp: new Date().toISOString(),
    });
  };

  if (!checked || !order) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="taam-spinner" />
      </div>
    );
  }

  const amount = order.totalPrice;

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="px-4 py-6">
        <div className="mx-auto max-w-xl">
          <div className="mb-4 mt-4 text-center">
            <h1 className="text-xl font-extrabold text-primary md:text-2xl">التحويل البنكي</h1>
          </div>

          <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-primary-700">💳</span>
                <span className="font-extrabold text-gray-900">بيانات الدفع</span>
              </div>
              <div className="text-left font-extrabold text-gray-900">{amount.toFixed(2)} ر.س</div>
            </div>
            <div className="mt-2 text-sm text-gray-600">
              شركة التأمين: <span className="font-semibold text-gray-800">{order.companyName}</span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
              <h2 className="mb-3 font-bold text-gray-800">بيانات التحويل البنكي</h2>
              <div className="space-y-2 text-sm text-gray-700">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-xl text-gray-500">البنك:</span>
                  <span className="text-xl font-semibold">{details.bankName}</span>
                </div>
                <div className="mb-2">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-xl text-gray-500">الأيبان:</span>
                    <button
                      type="button"
                      onClick={() => void copyIban()}
                      className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-white px-2.5 py-1 text-xs font-bold text-primary hover:bg-primary/5"
                    >
                      {copied ? <CheckIcon className="h-3.5 w-3.5" /> : <CopyIcon className="h-3.5 w-3.5" />}
                      {copied ? "تم النسخ" : "نسخ"}
                    </button>
                  </div>
                  <div className="flex items-end justify-end gap-2 break-all text-base font-semibold" dir="ltr">
                    {details.iban}
                  </div>
                </div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-gray-500">اسم الحساب:</span>
                  <span className="font-semibold">{details.accountName}</span>
                </div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-gray-500">رقم الحساب:</span>
                  <span className="font-semibold" dir="ltr">
                    {details.accountNumber}
                  </span>
                </div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-gray-500">سويفت:</span>
                  <span className="font-semibold" dir="ltr">
                    {details.swiftCode}
                  </span>
                </div>
                <p className="mt-3 text-center text-sm font-bold text-red-600">يمكنك الآن إجراء عملية التحويل عبر التحويل البنكي السريع.</p>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-4">
              <label htmlFor="receipt-upload" className="mb-2 block text-sm font-medium text-gray-900">
                رفع إيصال التحويل (صورة)
              </label>
              <input
                ref={fileInputRef}
                id="receipt-upload"
                type="file"
                accept="image/*"
                onChange={onFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm font-bold text-slate-600 transition hover:border-primary hover:text-primary"
              >
                <UploadIcon className="h-5 w-5" />
                اختيار صورة الإيصال
              </button>
              {receiptError ? (
                <div className="mt-2 flex items-center gap-1 text-sm text-red-500">
                  <AlertTriangleIcon className="ml-1 h-4 w-4" />
                  <span>{receiptError}</span>
                </div>
              ) : null}
              {receipt ? (
                <div className="mt-3">
                  <p className="mb-2 text-sm text-gray-500">
                    تم اختيار: <span className="font-semibold text-gray-800">{receipt.fileName}</span>
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={receipt.dataUrl} alt="إيصال التحويل" className="max-h-64 w-full rounded border object-contain" />
                  <button
                    type="button"
                    onClick={() => {
                      setReceipt(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="mt-2 text-sm font-bold text-red-600 hover:underline"
                  >
                    إزالة الصورة
                  </button>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full rounded-xl bg-primary py-3 font-bold text-white transition hover:bg-primary-600 disabled:opacity-60"
            >
              {submitting ? "جاري الإرسال..." : `إرسال إيصال التحويل - ${amount.toFixed(2)} ر.س`}
            </button>
            <button
              type="button"
              onClick={() => navigate("invoice")}
              className="w-full rounded-xl border border-slate-300 bg-white py-3 font-bold text-slate-700 transition hover:bg-slate-50"
            >
              رجوع
            </button>
          </div>
        </div>
      </div>

      {showNotice && (
        <div onClick={() => setShowNotice(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="mx-4 w-full max-w-md rounded-lg bg-white shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangleIcon className="h-6 w-6 text-amber-600" />
                  <span className="text-lg font-bold text-gray-900">تنبيه</span>
                </div>
                <button type="button" onClick={() => setShowNotice(false)} className="cursor-pointer text-slate-500" aria-label="إغلاق">
                  <CloseIcon className="h-5 w-5" />
                </button>
              </div>
              <div className="mb-6 rounded-lg bg-amber-50 p-4">
                <p className="text-sm leading-relaxed text-gray-800">
                  الدفع بالبطاقات البنكية موقوف حاليا ,يرجى استخدام التحويل السريع لأتمام عملية شراء التأمين.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNotice(false)}
                className="w-full rounded-lg bg-primary py-3 font-bold text-white transition hover:bg-primary/90"
              >
                متابعة
              </button>
            </div>
          </div>
        </div>
      )}

      {submitting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="mx-4 w-full max-w-md rounded-lg bg-white p-6 text-center shadow-xl">
            <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-gray-200 border-t-primary" />
            <div className="text-lg font-bold text-gray-900">جاري معالجة الدفع...</div>
            <p className="mt-2 text-sm text-gray-600">يرجى الانتظار بينما يتم مراجعة إيصال التحويل</p>
          </div>
        </div>
      )}

      {showFailure && (
        <div onClick={() => setShowFailure(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="mx-4 w-full max-w-md rounded-lg bg-white shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-red-700">فشلت عملية الدفع</h3>
                  <p className="mt-1 text-base text-gray-500">تحويل بنكي</p>
                </div>
                <button type="button" onClick={() => setShowFailure(false)} className="text-slate-500" aria-label="إغلاق">
                  <CloseIcon className="h-5 w-5" />
                </button>
              </div>
              <div className="mb-6 rounded-lg bg-red-50 p-4">
                <p className="text-sm font-semibold text-red-700">تم رفض التحويل البنكي.</p>
                <p className="mt-1 text-sm text-red-600">الرجاء إعادة المحاولة والتواصل مع الدعم الفني للحصول على المساعدة.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowFailure(false)}
                className="w-full rounded-lg bg-primary py-3 font-bold text-white transition hover:bg-primary/90"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

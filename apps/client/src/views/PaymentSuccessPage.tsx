"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { CheckCircleIcon, PrintIcon, ShieldIcon } from "@/components/ui/Icons";
import { getMotorAppData, getSelectedInsurance, insuranceTypeLabel } from "@/lib/app-data";
import { addOneYear, formatArabicDate, generatePolicyNumber } from "@/lib/format";
import { STORAGE_KEYS, readText, writeJSON } from "@/lib/storage";
import { getRouteQuery } from "@/lib/routes";

interface PolicyView {
  policyNumber: string;
  insuranceType: string;
  customerName: string;
  customerId: string;
  customerPhone: string;
  serialNumber: string;
  customCardNumber: string;
  carMake: string;
  carModel: string;
  carYear: string;
  carMakeModel: string;
  plateDisplay: string;
  selectedOptions: { label: string; price: number }[];
  companyName: string;
  companyLogo: string;
  totalPrice: number;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function policyRow(label: string, value: string, ltr = false): string {
  if (!value) return "";
  return `<tr><td>${escapeHtml(label)}</td><td${ltr ? ' class="ltr"' : ""}>${escapeHtml(value)}</td></tr>`;
}

export function PaymentSuccessPage() {
  const { navigate, sendPageNavigation, sendPolicyData, hydrated, ensureApplication, updateApplication, showToast } = useApp();
  const [policyNumber, setPolicyNumber] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reference, setReference] = useState("");
  const [mounted, setMounted] = useState(false);
  const sentRef = useRef(false);

  useEffect(() => {
    sendPageNavigation("نجاح الدفع");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const params = new URLSearchParams(getRouteQuery());
      setReference(params.get("refidss") || params.get("ref") || "");
    } catch {
      setReference("");
    }
    const motor = getMotorAppData();
    const start = motor?.InsuranceStartDate ? String(motor.InsuranceStartDate) : new Date().toISOString().slice(0, 10);
    setStartDate(start);
    setEndDate(addOneYear(start));
    setPolicyNumber(generatePolicyNumber());
    setMounted(true);
  }, [hydrated]);

  const motor = useMemo(() => getMotorAppData(), [mounted]);
  const selected = useMemo(() => getSelectedInsurance(), [mounted]);

  const view = useMemo<PolicyView>(() => {
    const vehicle = motor?.vicinfomainVehicle;
    const carMake = String(vehicle?.make || motor?.CarMakeModel || "").trim();
    const carModel = String(vehicle?.model || motor?.CarModel || "").trim();
    const carYear = String(vehicle?.year || motor?.ManufactureYear || motor?.modelYear || "").trim();
    const vehiclePlate = vehicle?.plateNumber || "";
    const options = Array.isArray(selected?.selectedOptions)
      ? selected.selectedOptions.map((option) => ({ label: option.label || "خدمة إضافية", price: Number(option.price || 0) }))
      : [];
    return {
      policyNumber,
      insuranceType: insuranceTypeLabel(selected?.insuranceType || motor?.TypeOfInsuranceContract),
      customerName: String(motor?.documentOwnerName || "").trim(),
      customerId: String(motor?.nationalIdIqama || motor?.sellerIdNumber || motor?.buyerIdNumber || "").trim(),
      customerPhone: String(motor?.phoneNumber || "").trim(),
      serialNumber: String(vehicle?.vin || motor?.serialNumber || "").trim(),
      customCardNumber: String(motor?.customCardNumber || "").trim(),
      carMake,
      carModel,
      carYear,
      carMakeModel: [carMake, carModel, carYear].filter(Boolean).join(" "),
      plateDisplay: vehiclePlate,
      selectedOptions: options,
      companyName: selected?.company?.compname || selected?.company?.name || "غير محدد",
      companyLogo: selected?.company?.logo || "",
      totalPrice: Number(selected?.totalPrice || 0),
    };
  }, [motor, selected, policyNumber]);

  useEffect(() => {
    if (!policyNumber || sentRef.current) return;
    sentRef.current = true;
    sendPolicyData({
      policyNumber,
      insuranceCompany: view.companyName,
      insuranceType: view.insuranceType,
      startDate,
      endDate,
      referenceId: reference || null,
      totalPrice: view.totalPrice,
      customerName: view.customerName,
      customerId: view.customerId,
      customerPhone: view.customerPhone,
      carMake: view.carMake,
      carModel: view.carModel,
      carYear: view.carYear,
      carMakeModel: view.carMakeModel,
      plateDisplay: view.plateDisplay,
      serialNumber: view.serialNumber,
      customCardNumber: view.customCardNumber,
      selectedOptions: view.selectedOptions,
      companyLogo: view.companyLogo,
      timestamp: new Date().toISOString(),
    });
    ensureApplication("motor");
    updateApplication({
      product: "motor",
      status: "policy_issued",
      stage: "policy",
      companyName: view.companyName,
      companyLogo: view.companyLogo,
      amount: view.totalPrice,
      policyNumber,
      reference: reference || undefined,
      issuedAt: new Date().toISOString(),
    });
    const paymentMethod = readText(STORAGE_KEYS.finalPaymentMethod) || "credit_card";
    writeJSON(STORAGE_KEYS.policyData, {
      policyNumber,
      startDate,
      endDate,
      companyName: view.companyName,
      totalPrice: view.totalPrice,
      paymentMethod,
      issuedAt: new Date().toISOString(),
    });
  }, [policyNumber, view, startDate, endDate, reference, sendPolicyData, ensureApplication, updateApplication]);

  const buildPrintHtml = (): string => {
    const issued = new Date().toLocaleDateString("ar-SA", { year: "numeric", month: "long", day: "numeric" });
    const policyRows = [
      policyRow("رقم الوثيقة", view.policyNumber, true),
      policyRow("شركة التأمين", view.companyName),
      policyRow("نوع التأمين", view.insuranceType),
      policyRow("تاريخ البداية", startDate ? formatArabicDate(startDate) : ""),
      policyRow("تاريخ الانتهاء", endDate ? formatArabicDate(endDate) : ""),
      policyRow("رقم المرجع", reference, true),
      policyRow("المبلغ المدفوع", view.totalPrice > 0 ? `${view.totalPrice.toFixed(2)} ريال` : ""),
    ].join("");
    const customerRows = [
      policyRow("اسم العميل", view.customerName),
      policyRow("رقم الهوية / الإقامة", view.customerId, true),
      policyRow("رقم الجوال", view.customerPhone, true),
    ].join("");
    const vehicleRows = [
      policyRow("ماركة المركبة", view.carMake),
      policyRow("موديل المركبة", view.carModel),
      policyRow("سنة الصنع", view.carYear, true),
      policyRow("ماركة وموديل السيارة", view.carMakeModel),
      policyRow("رقم اللوحة", view.plateDisplay, true),
      policyRow("رقم الشاصي", view.serialNumber, true),
      policyRow("رقم البطاقة الجمركية", view.customCardNumber, true),
    ].join("");
    const optionRows = view.selectedOptions
      .map(
        (option) =>
          `<tr><td>${escapeHtml(option.label || "خدمة إضافية")}</td><td>${Number(option.price || 0).toFixed(2)} ريال</td></tr>`,
      )
      .join("");
    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <title>وثيقة التأمين ${escapeHtml(view.policyNumber)}</title>
    <style>
      @page { size: A4; margin: 16mm; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 24px;
        color: #111827;
        background: #ffffff;
        font-family: 'Noto Kufi Arabic', Tahoma, Arial, sans-serif;
        direction: rtl;
        text-align: right;
      }
      .header {
        text-align: center;
        margin-bottom: 24px;
        padding-bottom: 16px;
        border-bottom: 2px solid #0a3550;
      }
      .header h1 { margin: 0 0 8px; color: #0a3550; font-size: 28px; }
      .header p { margin: 0; color: #4b5563; font-size: 14px; }
      .company {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 20px;
        padding: 16px;
        border: 1px dashed #93c5fd;
        border-radius: 12px;
        background: #eff6ff;
      }
      .company img { height: 56px; max-width: 180px; object-fit: contain; }
      .company-name { font-size: 18px; font-weight: 800; color: #0a3550; }
      .section { margin-bottom: 20px; page-break-inside: avoid; }
      .section h2 { margin: 0 0 12px; color: #0a3550; font-size: 18px; text-align: center; }
      table { width: 100%; border-collapse: collapse; border: 1px solid #dbeafe; }
      td { padding: 10px 12px; border: 1px solid #dbeafe; vertical-align: top; }
      tr:nth-child(even) td { background: #f8fafc; }
      td:first-child { width: 38%; font-weight: 700; color: #374151; background: #f1f5f9; }
      td:last-child { font-weight: 700; color: #111827; }
      .ltr { direction: ltr; unicode-bidi: plaintext; text-align: left; }
      .footer {
        margin-top: 28px;
        padding-top: 16px;
        border-top: 2px solid #0a3550;
        text-align: center;
        color: #6b7280;
        font-size: 12px;
      }
      .footer strong { color: #0a3550; }
      @media print { body { padding: 0; } }
    </style>
  </head>
  <body>
    <div class="header">
      <h1>وثيقة التأمين</h1>
      <p>نسخة جاهزة للطباعة / الحفظ كـ PDF</p>
    </div>

    ${
      view.companyLogo
        ? `<div class="company">
            <img src="${escapeHtml(view.companyLogo)}" alt="${escapeHtml(view.companyName)}" />
            <div class="company-name">${escapeHtml(view.companyName)}</div>
          </div>`
        : `<div class="company"><div class="company-name">${escapeHtml(view.companyName)}</div></div>`
    }

    <section class="section">
      <h2>تفاصيل الوثيقة</h2>
      <table><tbody>${policyRows}</tbody></table>
    </section>

    <section class="section">
      <h2>معلومات العميل</h2>
      <table><tbody>${customerRows}</tbody></table>
    </section>

    <section class="section">
      <h2>معلومات المركبة</h2>
      <table><tbody>${vehicleRows}</tbody></table>
    </section>

    ${
      optionRows
        ? `<section class="section"><h2>الخدمات الإضافية</h2><table><tbody>${optionRows}</tbody></table></section>`
        : ""
    }

    <div class="footer">
      <p><strong>تم إنشاء هذه الوثيقة بواسطة نظام BCare للتأمين</strong></p>
      <p>رقم الوثيقة: ${escapeHtml(view.policyNumber)} | تاريخ الإصدار: ${escapeHtml(issued)}</p>
      <p>هذه الوثيقة صالحة وموثقة إلكترونياً</p>
    </div>
  </body>
</html>`;
  };
  const handlePrint = () => {
    try {
      const html = buildPrintHtml();
      const printWindow = window.open("", "_blank", "noopener,noreferrer,width=900,height=1000");
      if (!printWindow) {
        showToast("يرجى السماح بالنوافذ المنبثقة لطباعة الوثيقة", "error");
        return;
      }
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      const triggerPrint = () => {
        try {
          printWindow.focus();
          printWindow.print();
        } catch {
          showToast("حدث خطأ أثناء تجهيز الوثيقة للطباعة", "error");
        }
      };
      printWindow.onload = triggerPrint;
      window.setTimeout(triggerPrint, 700);
    } catch {
      showToast("حدث خطأ أثناء تجهيز الوثيقة للطباعة", "error");
    }
  };

  if (!mounted) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="taam-spinner" />
      </div>
    );
  }

  const issuedDate = new Date().toLocaleDateString("ar-SA", { year: "numeric", month: "long", day: "numeric" });

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="container mx-auto max-w-2xl px-4 py-8">
        <div className="rounded-2xl bg-white p-8 shadow-lg">
          <div className="mb-8 text-center">
            <div className="mb-4 inline-flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
              <CheckCircleIcon className="h-12 w-12 text-green-600" />
            </div>
            <div>
              <h3 style={{ textAlign: "center", padding: 10, fontWeight: 800 }}>
                يتم الآن إصدار وثيقة التأمين الرجاء عدم إغلاق هذه الصفحة لمدة ١٠ دقائق حتى يتم إصدار وثيقتك بنجاح .
              </h3>
              <h4 style={{ textAlign: "center", padding: 10 }}>
                ملاحظة : يرجى تفعيل خدمة الواي فاي الانترنت المنزلي على جهازك حتى يتم التواصل معك من قبل خدمة العملاء لإرسال صورة عن الوثيقة
              </h4>
            </div>
          </div>

          <div className="mb-6 space-y-6 rounded-lg border border-dashed border-blue-300 bg-blue-50 p-6">
            <div>
              <h2 className="mb-4 text-center text-lg font-semibold text-gray-900">تفاصيل الوثيقة</h2>
              <div className="mb-4 flex items-center justify-between gap-3">
                {view.companyLogo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={view.companyLogo} alt={view.companyName} className="h-12 object-contain" />
                ) : (
                  <span />
                )}
                <span className="font-semibold text-gray-800">{view.companyName}</span>
              </div>
              <dl className="space-y-3 text-sm">
                {[
                  ["رقم الوثيقة", view.policyNumber, true],
                  ["نوع التأمين", view.insuranceType],
                  ["تاريخ البداية", startDate ? formatArabicDate(startDate) : ""],
                  ["تاريخ الانتهاء", endDate ? formatArabicDate(endDate) : ""],
                  ["رقم المرجع", reference, true],
                  ["المبلغ المدفوع", `${view.totalPrice.toFixed(2)} ريال`],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value, ltr]) => (
                    <div key={String(label)} className="flex items-start justify-between gap-4">
                      <dt className="text-gray-600">{label}:</dt>
                      <dd className={`font-semibold text-gray-900 ${ltr ? "text-left" : ""}`} dir={ltr ? "ltr" : undefined}>
                        {value}
                      </dd>
                    </div>
                  ))}
              </dl>
            </div>

            <div className="border-t border-blue-200 pt-4">
              <h3 className="mb-3 text-center text-base font-semibold text-gray-900">معلومات العميل</h3>
              <dl className="space-y-3 text-sm">
                {[
                  ["اسم العميل", view.customerName, false],
                  ["رقم الهوية / الإقامة", view.customerId, true],
                  ["رقم الجوال", view.customerPhone, true],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value, ltr]) => (
                    <div key={String(label)} className="flex items-start justify-between gap-4">
                      <dt className="text-gray-600">{label}:</dt>
                      <dd className={`font-semibold text-gray-900 ${ltr ? "text-left" : ""}`} dir={ltr ? "ltr" : undefined}>
                        {value}
                      </dd>
                    </div>
                  ))}
              </dl>
            </div>

            <div className="border-t border-blue-200 pt-4">
              <h3 className="mb-3 text-center text-base font-semibold text-gray-900">معلومات المركبة</h3>
              <dl className="space-y-3 text-sm">
                {[
                  ["ماركة المركبة", view.carMake, false],
                  ["موديل المركبة", view.carModel, false],
                  ["سنة الصنع", view.carYear, true],
                  ["ماركة وموديل السيارة", view.carMakeModel, false],
                  ["رقم اللوحة", view.plateDisplay, true],
                  ["رقم الشاصي", view.serialNumber, true],
                  ["رقم البطاقة الجمركية", view.customCardNumber, true],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value, ltr]) => (
                    <div key={String(label)} className="flex items-start justify-between gap-4">
                      <dt className="text-gray-600">{label}:</dt>
                      <dd className={`font-semibold text-gray-900 ${ltr ? "text-left" : ""}`} dir={ltr ? "ltr" : undefined}>
                        {value}
                      </dd>
                    </div>
                  ))}
              </dl>
            </div>

            {view.selectedOptions.length > 0 && (
              <div className="border-t border-blue-200 pt-4">
                <h3 className="mb-3 text-center text-base font-semibold text-gray-900">الخدمات الإضافية</h3>
                <div className="space-y-2">
                  {view.selectedOptions.map((option, index) => (
                    <div key={`${option.label}-${index}`} className="flex items-center justify-between gap-4 text-sm">
                      <span className="text-gray-600">{option.label || "خدمة إضافية"}</span>
                      <span className="font-semibold">{Number(option.price || 0).toFixed(2)} ريال</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mb-6 grid grid-cols-1 gap-4">
            <div className="flex items-center gap-3 rounded-lg border border-green-100 bg-green-50 p-4 text-sm text-green-800">
              <ShieldIcon className="h-5 w-5" />
              <span>وثيقة موثقة إلكترونياً — تاريخ الإصدار: {issuedDate}</span>
            </div>
            <div className="flex items-center gap-3 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
              <CheckCircleIcon className="h-5 w-5" />
              <span>تم إرسال نسخة من الوثيقة إلى بريدك الإلكتروني المسجل</span>
            </div>
          </div>

          <div className="rounded-lg bg-gray-50 p-4">
            <h4 className="mb-2 font-semibold text-gray-900">معلومات مهمة:</h4>
            <div className="space-y-1 text-sm text-gray-600">
              <p>• سيتم إرسال نسخة من الوثيقة إلى بريدك الإلكتروني</p>
              <p>• احتفظ برقم الوثيقة للرجوع إليه عند الحاجة</p>
              <p>• في حالة الطوارئ، اتصل بشركة التأمين مباشرة</p>
              <p>• يمكنك طباعة الوثيقة أو حفظها كملف PDF من الزر أعلاه</p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-bold text-white transition hover:bg-primary-600"
            >
              <PrintIcon className="h-5 w-5" />
              طباعة / حفظ PDF
            </button>
            <button
              type="button"
              onClick={() => navigate("home")}
              className="flex-1 rounded-xl border border-gray-300 bg-white px-4 py-3 font-bold text-gray-700 transition hover:bg-gray-50"
            >
              العودة للرئيسية
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

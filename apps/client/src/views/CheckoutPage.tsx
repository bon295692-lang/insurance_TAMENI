"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { StepProgress } from "@/components/ui/StepProgress";
import {
  getMotorAppData,
  getSelectedInsurance,
  insuranceTypeLabel,
  isValidMotorAppData,
} from "@/lib/app-data";
import type { MotorAppData, SelectedInsurance } from "@/lib/types";

export function CheckoutPage() {
  const { navigate, sendPageNavigation, hydrated } = useApp();
  const [data, setData] = useState<MotorAppData | null>(null);
  const [selected, setSelected] = useState<SelectedInsurance | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    sendPageNavigation("الملخص والدفع");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!hydrated) return;
    const motor = getMotorAppData();
    if (!isValidMotorAppData(motor)) {
      navigate("home", { replace: true });
      return;
    }
    setData(motor);
    setSelected(getSelectedInsurance());
    setChecked(true);
  }, [hydrated, navigate]);

  if (!checked) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="taam-spinner" />
      </div>
    );
  }

  const type = selected?.insuranceType;
  const total = selected?.totalPrice ?? null;
  const goEdit = () => {
    navigate(type === "thirdparty" ? "service_bas" : type === "plus" ? "service_plus" : "service_prem");
  };

  return (
    <div className="min-h-screen bg-primary-800 text-primary-50" dir="rtl">
      <div className="container mx-auto max-w-2xl px-4 py-6">
        <div className="rounded-2xl bg-primary-400 p-6 shadow-lg">
          <div className="mb-4 flex justify-center">
            <div className="w-full max-w-md rounded-full bg-primary-300 p-1">
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => navigate("service_bas")}
                  className={`flex-1 rounded-full px-4 py-2 font-semibold transition-colors ${
                    type === "thirdparty" ? "bg-action text-white" : "text-[#0e5f86] hover:bg-primary-200"
                  }`}
                >
                  ضد الغير
                </button>
                <button
                  type="button"
                  onClick={() => navigate("service_prem")}
                  className={`flex-1 rounded-full px-4 py-2 font-semibold transition-colors ${
                    type === "comprehensive" ? "bg-action text-white" : "text-[#0e5f86] hover:bg-primary-200"
                  }`}
                >
                  شامل
                </button>
                <button
                  type="button"
                  onClick={() => navigate("service_plus")}
                  className={`flex-1 rounded-full px-4 py-2 font-semibold transition-colors ${
                    type === "plus" ? "bg-action text-white" : "text-[#0e5f86] hover:bg-primary-200"
                  }`}
                >
                  بلس
                </button>
              </div>
            </div>
          </div>

          <StepProgress
            steps={[
              { label: "البيانات الأساسية", state: "done" },
              { label: "بيانات التأمين", state: "done" },
              { label: "قائمة الأسعار", state: "done" },
              { label: "الملخص والدفع", state: "active" },
            ]}
          />

          <div className="mt-4 space-y-3">
            <h2 className="text-xl font-bold">الملخص</h2>
            <div className="rounded-xl bg-primary-300 p-4">
              <div className="flex justify-between gap-4">
                <span className="text-primary-100">شركة التأمين</span>
                <span className="flex items-center gap-2 font-semibold">
                  {selected?.company?.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selected.company.logo}
                      alt={selected.company.compname || selected.company.name || "company"}
                      className="h-6 w-auto rounded bg-white/90 px-1 object-contain"
                      loading="lazy"
                    />
                  ) : null}
                  <span>{selected?.company?.compname || selected?.company?.name || "غير محدد"}</span>
                </span>
              </div>
              <div className="mt-2 flex justify-between gap-4">
                <span className="text-primary-100">نوع التأمين</span>
                <span className="font-semibold">{selected ? insuranceTypeLabel(type) : "غير محدد"}</span>
              </div>
              <div className="mt-2 flex justify-between gap-4">
                <span className="text-primary-100">الإجمالي</span>
                <span className="font-bold text-primary-700">{total ? `${total} ريال` : "—"}</span>
              </div>
            </div>
            <div className="rounded-xl bg-primary-300 p-4">
              <div className="text-sm text-primary-100">بيانات العميل (مختصر)</div>
              <div className="mt-2 space-y-1 text-sm">
                <div>الاسم: {data?.documentOwnerName || "—"}</div>
                <div>الجوال: {data?.phoneNumber || "—"}</div>
                <div>الهوية: {data?.nationalIdIqama || data?.sellerIdNumber || "—"}</div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={goEdit}
                className="rounded-lg bg-primary-300 py-3 font-semibold text-primary-50 hover:bg-primary-200"
              >
                تعديل الاختيار
              </button>
              <button
                type="button"
                onClick={() => navigate("pay")}
                className="rounded-lg bg-action py-3 font-bold text-white hover:bg-action-600"
              >
                متابعة الدفع
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

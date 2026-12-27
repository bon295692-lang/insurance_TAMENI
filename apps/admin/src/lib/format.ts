export function formatDateTime(value: string): string {
  try {
    return new Intl.DateTimeFormat("ar-SA", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(new Date(value));
  } catch {
    return value;
  }
}

export const leadStatusLabels: Record<string, string> = {
  NEW: "جديد",
  REVIEWING: "قيد المراجعة",
  QUOTED: "تم التسعير",
  CONVERTED: "محوّل",
  LOST: "مفقود"
};

export function leadStatusClass(status: string): string {
  if (status === "CONVERTED") return "bg-emerald-50 text-emerald-700";
  if (status === "REVIEWING") return "bg-amber-50 text-amber-700";
  if (status === "LOST") return "bg-red-50 text-red-700";
  if (status === "QUOTED") return "bg-brand-50 text-brand-700";
  return "bg-slate-100 text-slate-600";
}

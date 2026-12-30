export function formatDateTime(value: string): string {
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    const dateText = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      numberingSystem: "arab"
    }).format(date);
    const timeText = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      numberingSystem: "arab"
    }).format(date);
    return `${dateText} ${timeText}`;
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

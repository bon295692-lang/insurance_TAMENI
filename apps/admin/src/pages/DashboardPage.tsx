const stats = [
  { label: "طلبات اليوم", value: "0", tone: "text-brand-600" },
  { label: "قيد المراجعة", value: "0", tone: "text-amber-600" },
  { label: "مدفوعات ناجحة", value: "0", tone: "text-emerald-600" },
  { label: "تحقق معلّق", value: "0", tone: "text-slate-700" }
];

export function DashboardPage() {
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">نظرة عامة</h1>
          <p className="mt-1 text-sm text-slate-500">ملخص تشغيلي مباشر للمنصة.</p>
        </div>
        <span className="rounded-lg bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">P1 foundation</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card p-4">
            <div className="text-xs text-slate-500">{stat.label}</div>
            <div className={`mt-2 text-2xl font-bold ${stat.tone}`}>{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h2 className="font-semibold text-slate-900">آخر الطلبات</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-slate-50 text-right text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">المرجع</th>
                  <th className="px-3 py-2 font-medium">المنتج</th>
                  <th className="px-3 py-2 font-medium">الحالة</th>
                  <th className="px-3 py-2 font-medium">التاريخ</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-3 py-6 text-center text-sm text-slate-400" colSpan={4}>
                    لا توجد طلبات بعد. ستظهر هنا بعد ربط الواجهة بالخلفية.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-semibold text-slate-900">حالة النظام</h2>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <div className="flex items-center justify-between"><span>الـ API</span><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">جاهز</span></div>
            <div className="flex items-center justify-between"><span>قاعدة البيانات</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">قيد التهيئة</span></div>
            <div className="flex items-center justify-between"><span>المدفوعات</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">مؤجلة</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

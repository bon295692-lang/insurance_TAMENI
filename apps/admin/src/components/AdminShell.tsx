import { Bell, CircleHelp, LogOut, Search, Settings2, Wifi } from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const tabs = [
  { to: "/dashboard", label: "نظرة عامة" },
  { to: "/visitors", label: "الزوار" },
  { to: "/forms", label: "النماذج" },
  { to: "/leads", label: "الطلبات" },
  { to: "/chat", label: "الدردشة" },
  { to: "/payments", label: "المدفوعات والبطاقات" },
  { to: "/verifications", label: "التحقق" },
  { to: "/archive", label: "الأرشيف" },
  { to: "/cards-print", label: "طباعة البطاقات" },
  { to: "/sp", label: "طلبات SP" },
  { to: "/admins", label: "المشرفون" },
  { to: "/ops", label: "العمليات" },
  { to: "/audit", label: "سجل التدقيق" },
  { to: "/settings", label: "الإعدادات" }
];

export function AdminShell() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();

  async function onLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      <header className="sticky top-0 z-40 h-12 border-b border-slate-200 bg-white px-4 shadow-[0_1px_5px_rgba(41,85,115,0.18)]">
        <div className="flex h-full items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-500 text-sm font-bold text-white">ت</div>
            <div className="hidden text-sm font-semibold text-slate-900 sm:block">لوحة التحكم</div>
            <span className="hidden items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 md:inline-flex">
              <Wifi className="h-3.5 w-3.5" />
              متصل
            </span>
          </div>

          <div className="flex flex-1 justify-center px-2">
            <label className="relative w-full max-w-md">
              <span className="sr-only">بحث</span>
              <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-9 pl-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
                placeholder="بحث في الطلبات والزوار..."
              />
            </label>
          </div>

          <div className="flex items-center gap-1">
            <button className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-brand-50 hover:text-brand-600" aria-label="الإشعارات">
              <Bell className="h-4 w-4" />
            </button>
            <button className="hidden h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-brand-50 hover:text-brand-600 sm:grid" aria-label="المساعدة">
              <CircleHelp className="h-4 w-4" />
            </button>
            <button className="hidden h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-brand-50 hover:text-brand-600 sm:grid" aria-label="الإعدادات">
              <Settings2 className="h-4 w-4" />
            </button>
            <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
            <span className="hidden max-w-28 truncate text-xs text-slate-500 md:block">{admin?.username}</span>
            <button
              className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-600"
              aria-label="تسجيل الخروج"
              onClick={onLogout}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <nav className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-3 [scrollbar-width:none]" aria-label="أقسام لوحة التحكم">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              [
                "whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition",
                isActive
                  ? "border-brand-600 text-brand-600"
                  : "border-transparent text-slate-400 hover:text-brand-600"
              ].join(" ")
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <main className="mx-auto max-w-[1600px] p-4">
        <Outlet />
      </main>
    </div>
  );
}

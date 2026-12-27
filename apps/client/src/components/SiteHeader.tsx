import Link from "next/link";

const links = [
  { href: "/insurance/motor", label: "تأمين السيارات" },
  { href: "/insurance/health", label: "التأمين الصحي" },
  { href: "/support", label: "الدعم" }
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold text-brand-600">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-500 text-white">ت</span>
          تأميني
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="transition hover:text-brand-600">
              {link.label}
            </Link>
          ))}
        </nav>
        <Link href="/quote/motor" className="btn-primary">
          اطلب عرض سعر
        </Link>
      </div>
    </header>
  );
}

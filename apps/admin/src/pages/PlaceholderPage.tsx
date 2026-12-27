export function PlaceholderPage({ title }: { title: string }) {
  return (
    <div>
      <h1 className="text-lg font-bold text-slate-900">{title}</h1>
      <div className="card mt-4 p-8 text-center text-sm text-slate-500">
        هذا القسم جزء من الخطة. سيتم ربطه بالـ API والصلاحيات في المرحلة التالية.
      </div>
    </div>
  );
}

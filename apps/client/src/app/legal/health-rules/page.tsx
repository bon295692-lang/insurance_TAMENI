import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "قواعد ولوائح مجلس الضمان الصحي التعاوني",
};

export default function HealthRulesPage() {
  return (
    <main className="container mx-auto max-w-3xl px-4 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">قواعد ولوائح مجلس الضمان الصحي التعاوني</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600">
          هذه الصفحة توضح المرجعيات التنظيمية المعتمدة في نموذج الإفصاح الطبي لتأمين الصحة.
        </p>

        <section id="decisions" className="mt-8 space-y-2 scroll-mt-24">
          <h2 className="text-lg font-bold text-primary-800">القواعد والقرارات ذات الصلة</h2>
          <p className="text-sm leading-7 text-slate-700">
            يلتزم صاحب العمل بجميع متطلبات مجلس الضمان الصحي التعاوني والقواعد والقرارات الصادرة عنه
            فيما يتعلق بالتغطية التأمينية الصحية والالتزامات التعاقدية والإفصاح الطبي.
          </p>
        </section>

        <section id="list5" className="mt-8 space-y-2 scroll-mt-24">
          <h2 className="text-lg font-bold text-primary-800">اللوائح التنفيذية</h2>
          <p className="text-sm leading-7 text-slate-700">
            تشمل اللوائح التنفيذية متطلبات الإفصاح عن الحالات الطبية، والاستثناءات، وضوابط التغطية
            للأعضاء المؤمن عليهم، وتُطبَّق وفق الأنظمة المعتمدة داخل المملكة العربية السعودية.
          </p>
        </section>

        <div className="mt-8 flex flex-wrap gap-3">
          <a href="/quote/health" className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white">
            العودة إلى تأمين الصحة
          </a>
          <a href="/" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700">
            الصفحة الرئيسية
          </a>
        </div>
      </div>
    </main>
  );
}

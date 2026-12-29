"use client";

import { useEffect } from "react";
import { useApp } from "@/components/providers/AppProvider";

const SECTIONS = [
  {
    title: "مقدمة",
    body: "تلتزم شركة تري الرقمية لوكالة التأمين («تأميني») بحماية خصوصية عملائها وبياناتهم الشخصية. يوضح إشعار الخصوصية هذا كيفية جمع المعلومات واستخدامها ومشاركتها وحفظها عند استخدام منصة تأميني وخدماتها الإلكترونية.",
  },
  {
    title: "البيانات التي نجمعها",
    body: "قد نجمع البيانات التي تقدمها طوعاً مثل الاسم الكامل، رقم الهوية الوطنية أو الإقامة، رقم الجوال، تاريخ الميلاد، بيانات المركبة، وبيانات المؤمن لهم في التأمين الطبي. كما نجمع بيانات تقنية مثل عنوان IP ونوع المتصفح ونظام التشغيل وسجل الاستخدام لتحسين جودة الخدمة.",
  },
  {
    title: "الغرض من الاستخدام",
    body: "نستخدم بياناتك لإصدار عروض أسعار التأمين، مقارنة العروض، إتمام عمليات الشراء والدفع، إصدار الوثائق، إدارة الحسابات، الرد على الاستفسارات والدعم الفني، والالتزام بالمتطلبات النظامية الصادرة عن الجهات المختصة.",
  },
  {
    title: "مشاركة البيانات",
    body: "قد نشارك البيانات مع شركات التأمين المرخصة ومزودي خدمات الدفع والجهات الحكومية المختصة بالقدر اللازم لإتمام الخدمة أو الوفاء بالالتزامات النظامية. لا نبيع بياناتك الشخصية لأي طرف ثالث لأغراض تسويقية.",
  },
  {
    title: "حماية المعلومات",
    body: "نطبق تدابير أمنية تقنية وتنظيمية مناسبة لحماية بياناتك من الوصول غير المصرح به أو التعديل أو الإفشاء أو الإتلاف، بما في ذلك التشفير وضوابط الوصول الداخلية والمراقبة المستمرة.",
  },
  {
    title: "حفظ البيانات",
    body: "نحتفظ ببياناتك للمدة اللازمة لتحقيق الأغراض الموضحة في هذا الإشعار أو وفقاً لما تقتضيه الأنظمة واللوائح المعمول بها في المملكة العربية السعودية، ثم يتم إتلافها أو إخفاء هويتها بطريقة آمنة.",
  },
  {
    title: "حقوقك",
    body: "يحق لك طلب الاطلاع على بياناتك الشخصية أو تصحيحها أو تحديثها أو طلب حذفها وفقاً للضوابط النظامية، كما يحق لك الاعتراض على معالجتها في حالات معينة. يمكنك تقديم الطلب عبر قنوات التواصل الرسمية.",
  },
  {
    title: "ملفات تعريف الارتباط (Cookies)",
    body: "نستخدم ملفات تعريف الارتباط والتقنيات المشابهة لتذكر تفضيلاتك مثل اللغة وحالة الجلسة وتجربة الاستخدام. يمكنك التحكم في إعدادات ملفات تعريف الارتباط من خلال متصفحك، مع العلم أن تعطيلها قد يؤثر على بعض وظائف المنصة.",
  },
  {
    title: "التحديثات والتواصل",
    body: "قد نقوم بتحديث إشعار الخصوصية هذا من وقت لآخر، وسيتم نشر النسخة المحدثة على هذه الصفحة مع تاريخ آخر تحديث. لأي استفسار بشأن الخصوصية يمكنك التواصل معنا عبر الرقم الموحد 8002444455 أو من خلال مركز المساعدة.",
  },
];

export function PrivacyPage() {
  const { navigate, sendPageNavigation } = useApp();

  useEffect(() => {
    sendPageNavigation("سياسة الخصوصية وإشعار الخصوصية");
  }, [sendPageNavigation]);

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <section className="bg-primary-800 py-10 text-white">
        <div className="container mx-auto max-w-4xl px-4">
          <p className="mb-2 text-sm text-primary-100">شركة تري الرقمية لوكالة التأمين</p>
          <h1 className="text-2xl font-bold lg:text-4xl">سياسة الخصوصية وإشعار الخصوصية</h1>
          <p className="mt-3 text-sm leading-7 text-primary-100">آخر تحديث: 2026</p>
        </div>
      </section>

      <main className="container mx-auto max-w-4xl px-4 py-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:p-8">
          <p className="mb-6 rounded-xl border border-primary-200 bg-primary-light p-4 text-sm leading-8 text-slate-700">
            باستخدامك منصة تأميني فإنك تقر بقراءة وفهم سياسة الخصوصية وإشعار الخصوصية هذا والموافقة على ما ورد فيه. إذا كنت لا توافق على أي جزء منه، يرجى التوقف عن استخدام المنصة.
          </p>

          <nav aria-label="محتويات السياسة" className="mb-8 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="mb-2 text-sm font-bold text-slate-800">محتويات الصفحة</p>
            <ol className="grid gap-1 text-sm text-primary sm:grid-cols-2">
              {SECTIONS.map((section, index) => (
                <li key={section.title}>
                  <a href={`#privacy-section-${index + 1}`} className="hover:underline">
                    {index + 1}. {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="space-y-8">
            {SECTIONS.map((section, index) => (
              <section key={section.title} id={`privacy-section-${index + 1}`}>
                <h2 className="mb-2 text-lg font-bold text-slate-900">{section.title}</h2>
                <p className="text-sm leading-8 text-slate-600">{section.body}</p>
              </section>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
            <button type="button" onClick={() => navigate("support")} className="rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-600">
              التواصل مع الدعم
            </button>
            <button type="button" onClick={() => navigate("home")} className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
              العودة للرئيسية
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { StepProgress } from "@/components/ui/StepProgress";
import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";
import type { HealthDeclaration, HealthMember } from "@/lib/types";

const QUESTIONS = [
  { key: "q1" as const, text: "هل تم اجراء عملية جراحية خلال آخر 12 شهر؟" },
  { key: "q2" as const, text: "هل تم تشخيصك بأي من الأمراض المزمنة؟" },
  { key: "q3" as const, text: "هل تم تشخيصك بأي من الأمراض الوراثية أو التشوهات الخلقية؟" },
];

const EMPTY_DECLARATION: Omit<HealthDeclaration, "idNumber"> = { q1: false, q2: false, q3: false, saved: false };

export function HealthStep3Page() {
  const { navigate, sendPageNavigation, socket, userInfo, hydrated } = useApp();
  const [members, setMembers] = useState<HealthMember[]>([]);
  const [declarations, setDeclarations] = useState<Record<string, HealthDeclaration>>({});
  const [terms, setTerms] = useState(false);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [termsOpen, setTermsOpen] = useState(true);

  useEffect(() => {
    sendPageNavigation("الإفصاحات الطبية");
  }, [sendPageNavigation]);

  useEffect(() => {
    if (!hydrated) return;
    const storedMembers = readJSON<HealthMember[]>(STORAGE_KEYS.healthMembers, []);
    setMembers(Array.isArray(storedMembers) ? storedMembers : []);
    const storedDeclarations = readJSON<Record<string, HealthDeclaration>>(STORAGE_KEYS.healthDeclarations, {});
    const initial: Record<string, HealthDeclaration> = {};
    if (storedDeclarations && typeof storedDeclarations === "object") {
      for (const [key, value] of Object.entries(storedDeclarations)) {
        if (value && typeof value === "object") {
          initial[key] = {
            idNumber: key,
            q1: Boolean(value.q1),
            q2: Boolean(value.q2),
            q3: Boolean(value.q3),
            saved: Boolean(value.saved),
          };
        }
      }
    }
    setDeclarations(initial);
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      writeJSON(STORAGE_KEYS.healthDeclarations, declarations);
    } catch {
      /* ignore */
    }
  }, [declarations, hydrated]);

  const getDeclaration = (idNumber: string): HealthDeclaration =>
    declarations[idNumber] ?? { idNumber, ...EMPTY_DECLARATION };

  const stats = useMemo(() => {
    let withDeclaration = 0;
    for (const member of members) {
      const decl = getDeclaration(member.idNumber);
      if (decl.q1 || decl.q2 || decl.q3) withDeclaration += 1;
    }
    return { total: members.length, declaration: withDeclaration, noDeclaration: Math.max(0, members.length - withDeclaration) };
  }, [members, declarations]);

  const allSaved = members.length > 0 && members.every((member) => getDeclaration(member.idNumber).saved);
  const canNext = allSaved && terms;

  const updateAnswer = (idNumber: string, key: "q1" | "q2" | "q3", value: boolean) => {
    setDeclarations((prev) => ({
      ...prev,
      [idNumber]: {
        ...getDeclaration(idNumber),
        [key]: value,
        saved: false,
      },
    }));
  };

  const saveDeclaration = (idNumber: string) => {
    setDeclarations((prev) => ({
      ...prev,
      [idNumber]: { ...getDeclaration(idNumber), idNumber, saved: true },
    }));
    setEditingId(null);
  };

  const goNext = () => {
    if (!canNext) return;
    if (!socket?.connected) {
      alert("الاتصال غير متاح. يرجى المحاولة مرة أخرى.");
      return;
    }
    const key = `health_declarations:${userInfo?.uuid || "guest"}`;
    writeJSON(STORAGE_KEYS.healthDeclarations, declarations);
    socket.emit("health3:submitted", {
      step: "healthcare step3",
      submissionKey: key,
      declarations,
      acceptTerms: terms,
      userId: userInfo?.uuid ?? "guest",
      uuid: userInfo?.uuid ?? "guest",
      timestamp: new Date().toISOString(),
    });
    navigate("healthcare_step4");
  };

  const filteredMembers = search.trim() ? members.filter((member) => member.idNumber.includes(search.trim())) : members;

  return (
    <div id="policySteps" role="application" className="wizard clearfix min-h-screen bg-white" dir="rtl">
      <div className="mx-auto max-w-5xl">
        <div className="m-4 rounded-2xl bg-white p-6 shadow-lg">
          <StepProgress
            steps={[
              { label: "تفاصيل الشركة", state: "done" },
              { label: "معلومات المؤمن لهم", state: "done" },
              { label: "الإفصاحات الطبية", state: "active" },
              { label: "قائمة الأسعار", state: "todo" },
              { label: "الدفع", state: "todo" },
            ]}
          />

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <h1 className="text-xl font-bold text-slate-900">الإفصاح الطبي</h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                إليك قائمة جميع الموظفين والتابعين التي ينبغي تعبئة نموذج الافصاح الطبي لهم، الرجاء تعبئة بيانات الإفصاح الطبي لكل شخص على حدى
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-800">المؤمن لهم</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                    لا يوجد افصاح طبي: {stats.noDeclaration}
                  </span>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700">
                    افصاح طبي: {stats.declaration}
                  </span>
                  <span className="rounded-full bg-primary-light px-3 py-1 text-xs font-bold text-primary">
                    المجموع الكلي: {stats.total}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-600">قائمة المطلوب التأمين الطبي لهم</span>
                <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-500">فلترة</span>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value.replace(/\D/g, ""))}
                  placeholder="البحث برقم الهوية"
                  dir="ltr"
                  inputMode="numeric"
                  className="h-10 flex-1 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              {members.length === 0 ? (
                <div className="mt-5 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                  لا يوجد مؤمن لهم. الرجاء الرجوع وإضافة مؤمن لهم أولاً.
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => navigate("healthcare_step2")}
                      className="rounded-lg bg-primary px-5 py-2 text-sm font-bold text-white"
                    >
                      الرجوع
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {filteredMembers.map((member) => {
                    const decl = getDeclaration(member.idNumber);
                    const isEditing = editingId === member.idNumber;
                    return (
                      <div key={member.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 className="font-bold text-slate-900">{member.fullName}</h3>
                            <p className="mt-1 text-xs text-slate-500" dir="ltr">
                              رقم الهوية: {member.idNumber}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {member.memberType === "employee" ? "موظف" : "تابع"} · {member.insuranceClass}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {decl.saved ? (
                              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">تم الحفظ</span>
                            ) : (
                              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">لم يتم الحفظ</span>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingId(isEditing ? null : member.idNumber)}
                              className="rounded-lg border border-primary px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/5"
                            >
                              {isEditing ? "إغلاق" : "تعديل الافصاح"}
                            </button>
                          </div>
                        </div>

                        {!isEditing && decl.saved ? (
                          <div className="mt-3 grid gap-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                            {QUESTIONS.map((question) => (
                              <div key={question.key} className="flex items-center justify-between gap-2">
                                <span>{question.text}</span>
                                <span className={`font-bold ${decl[question.key] ? "text-red-600" : "text-emerald-600"}`}>
                                  {decl[question.key] ? "نعم" : "لا"}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="mt-4 space-y-4">
                            {QUESTIONS.map((question) => (
                              <div key={question.key} className="rounded-xl border border-slate-100 p-3">
                                <p className="mb-3 text-sm font-medium text-slate-800">{question.text}</p>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => updateAnswer(member.idNumber, question.key, false)}
                                    className={`flex-1 rounded-lg border px-4 py-2 text-sm font-bold transition ${
                                      !decl[question.key]
                                        ? "border-primary bg-primary text-white"
                                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                    }`}
                                  >
                                    لا
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updateAnswer(member.idNumber, question.key, true)}
                                    className={`flex-1 rounded-lg border px-4 py-2 text-sm font-bold transition ${
                                      decl[question.key]
                                        ? "border-red-500 bg-red-500 text-white"
                                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                    }`}
                                  >
                                    نعم
                                  </button>
                                </div>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() => saveDeclaration(member.idNumber)}
                              className="w-full rounded-lg bg-action py-2.5 text-sm font-bold text-white hover:bg-action-600"
                            >
                              حفظ
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {members.length > 0 && !allSaved ? (
                <p className="mt-3 text-center text-sm font-semibold text-amber-600">لا تنسي حفظ الأفصاح لكل المؤمن لهم</p>
              ) : null}
            </div>

            <aside className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-base font-bold text-slate-900">الشروط والأحكام الخاصة بالإفصاح الطبي</h3>
                <p className="mt-1 text-xs font-semibold text-slate-500">يرجى القراءة بعناية</p>
                <button
                  type="button"
                  onClick={() => setTermsOpen((prev) => !prev)}
                  className="mt-2 text-xs font-bold text-primary"
                >
                  {termsOpen ? "إخفاء التفاصيل" : "عرض التفاصيل"}
                </button>
                {termsOpen ? (
                  <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1 text-xs leading-6 text-slate-600">
                    <p>من خلال المضي قدمًا في خدمتنا ، فإنك تعلن بموجب هذا عن كل ما هو قادم</p>
                    <p>
                      <strong>١ - </strong> أقر بموجب هذا بأن جميع المؤمن لهم غير المختارين ليسوا بحاجة لإفصاح طبي (اسئلة الإفصاح الطبي سيتم الإجابة عنها بـ &apos;لا&apos; مع عدم ذكر الوزن والطول)
                    </p>
                    <p>
                      أتعهد بأنني قدمت معلومات صحيحة وأوافق على منح شركة تأميني للتأمين (وسطاء تأمين و إعادة تأمين) لتكون وسيط التأمين الحصري لنا لإجراء المفاوضات باسمنا و نيابة عنا مع أي شركة تأمين بخصوص برامج التأمين الصحي مع الموافقة على منح تأميني الحق في استخدام هذه المعلومات ومشاركتها مع شركات التأمين والاستعلام عن بيانات الشركة و/أو بيانات الموظفين.
                    </p>
                    <p>
                      <strong>٣ - </strong> أتعهد بأن جميع الإفصاحات الطبية تم تعبئتها بالرجوع إلى الموظف ذو العلاقة نفسه وذلك لغرض التسعير بالشكل الصحيح ولضمان الحصول على خدمات الرعاية الصحية بالشكل المطلوب، هذا يعني:
                    </p>
                    <p>
                      <strong> أ. </strong> أنت تؤكد أن المعلومات في جميع الإفصاحات الطبية صحيحة وقبول العروض سيكون على أساس هذه المعلومات وأن شركة التأمين لديها الحق في الاتصال المستشفيات التي تتعامل معها لجمع أي معلومات طبية مطلوبة لتقييم المخاطر.
                    </p>
                    <p>
                      <strong> ب. </strong> أنت توافق على أن شركة التأمين لديها الحق في رفض التغطية/المطالبات بالكامل في حالة عدم الإفصاح عن أي حالات قبل التاريخ التعاقدي أو قبل التسجيل أو إضافة مؤمن جديد خلال فترة العقد
                    </p>
                    <p>
                      <strong> ج. </strong> أنت تؤكد القراءة وفهم جميع النقاط المقدمة في نموذج الإفصاح الطبي وأنت توافق في حالة ذكر ان كافة الأعضاء ليس لديهم إفصاحات طبية فإن كافة الأعضاء يتمتعو بالحالة الصحية الطبيعة وفقا للعمر والجنس
                    </p>
                    <p>
                      <strong> د. </strong> الفشل في ملء معلومات الوزن والطول سيؤدي إلى رفض تغطية تكلفة السمنة الجراحة.
                    </p>
                    <p>
                      <strong>٤ - </strong> أعلن كصاحب عمل ان التزم بجميع متطلبات{" "}
                      <a className="font-bold underline" href="https://cchi.gov.sa/rules/pages/decisions.aspx" target="_blank" rel="noreferrer">
                        قواعد مجلس الضمان الصحي التعاوني
                      </a>{" "}
                      و{" "}
                      <a className="font-bold underline" href="https://cchi.gov.sa/rules/pages/list5.aspx" target="_blank" rel="noreferrer">
                        لوائح المجلس
                      </a>{" "}
                      والقرارات ذات الصلة.
                    </p>
                  </div>
                ) : null}
                <label className="mt-4 flex items-start gap-2 text-xs font-semibold leading-6 text-slate-800">
                  <input
                    type="checkbox"
                    checked={terms}
                    onChange={(event) => setTerms(event.target.checked)}
                    className="mt-1 h-4 w-4"
                  />
                  <span>أنا أفهم وأقبل كل والشروط والأحكام المذكورة أعلاه</span>
                </label>
              </div>
            </aside>
          </div>

          <div className="mt-6 flex justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => navigate("healthcare_step2")}
              className="h-12 flex-1 rounded-lg bg-gray-100 font-bold text-gray-800 hover:bg-gray-200"
            >
              السابق
            </button>
            <button
              type="button"
              onClick={goNext}
              disabled={!canNext}
              className="h-12 flex-1 rounded-lg bg-primary font-bold text-white hover:bg-primary-600 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              التالي
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

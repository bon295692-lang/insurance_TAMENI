import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { Alert, Badge, PageHeader, ui } from "../components/AdminUI";

type FeatureFlag = { key: string; enabled: boolean; updatedAt: string; rulesJson: unknown };
type BankDetails = { bankName: string; accountName: string; iban: string; accountNumber: string; swiftCode: string };
type Setting<T> = { key: string; value: T; updatedAt: string | null };

const emptyBank: BankDetails = { bankName: "", accountName: "", iban: "", accountNumber: "", swiftCode: "" };

export function SettingsPage() {
  const { csrfToken } = useAuth();
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [bank, setBank] = useState<BankDetails>(emptyBank);
  const [siteUrl, setSiteUrl] = useState("");
  const [countries, setCountries] = useState<string[]>([]);
  const [blockedIps, setBlockedIps] = useState<string[]>([]);
  const [quickReplies, setQuickReplies] = useState<string[]>([]);
  const [newCountry, setNewCountry] = useState("");
  const [newIp, setNewIp] = useState("");
  const [newReply, setNewReply] = useState("");
  const [editingReply, setEditingReply] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const [ipSearch, setIpSearch] = useState("");
  const [importTable, setImportTable] = useState("visitors");
  const [importCsv, setImportCsv] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const loadFlags = useCallback(() => {
    apiFetch<{ items: FeatureFlag[] }>("/admin/feature-flags")
      .then((data) => setFlags(data.items))
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل الإعدادات"));
  }, []);

  const loadSettings = useCallback(() => {
    Promise.all([
      apiFetch<Setting<BankDetails>>("/admin/settings/bankTransferDetails"),
      apiFetch<Setting<string>>("/admin/settings/siteUrl"),
      apiFetch<Setting<string[]>>("/admin/settings/allowedCountries"),
      apiFetch<Setting<string[]>>("/admin/settings/blockedIps"),
      apiFetch<Setting<string[]>>("/admin/settings/quickReplies")
    ])
      .then(([bankResult, siteResult, countriesResult, ipsResult, repliesResult]) => {
        setBank({ ...emptyBank, ...(bankResult.value ?? {}) });
        setSiteUrl(siteResult.value ?? "");
        setCountries(Array.isArray(countriesResult.value) ? countriesResult.value : []);
        setBlockedIps(Array.isArray(ipsResult.value) ? ipsResult.value : []);
        setQuickReplies(Array.isArray(repliesResult.value) ? repliesResult.value : []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل إعدادات الموقع"));
  }, []);

  useEffect(() => {
    loadFlags();
    loadSettings();
  }, [loadFlags, loadSettings]);

  async function saveSetting(key: string, value: unknown, successMessage: string) {
    if (!csrfToken) return;
    setError("");
    setMessage("");
    setSaving(true);
    try {
      await apiFetch(`/admin/settings/${key}`, { method: "PATCH", csrfToken, body: JSON.stringify({ value }) });
      setMessage(successMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر حفظ الإعداد");
    } finally {
      setSaving(false);
    }
  }

  async function onFeatureFlagSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!csrfToken) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const key = String(form.get("key") ?? "").trim();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/feature-flags/${encodeURIComponent(key)}`, {
        method: "PATCH",
        csrfToken,
        body: JSON.stringify({ enabled: form.get("enabled") === "on", reason: String(form.get("reason") ?? "") })
      });
      setMessage(`تم تحديث المفتاح ${key}`);
      loadFlags();
      formElement.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث الإعداد");
    } finally {
      setSaving(false);
    }
  }

  async function exportTable(table: string) {
    try {
      const result = await apiFetch<{ filename: string; content: string; count: number }>(`/admin/export?table=${encodeURIComponent(table)}`);
      const blob = new Blob([result.content], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.filename;
      anchor.click();
      URL.revokeObjectURL(url);
      setMessage(`تم تصدير ${result.count} صف من ${table}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر التصدير");
    }
  }

  function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImportCsv(typeof reader.result === "string" ? reader.result : "");
    reader.readAsText(file);
  }

  async function runImport() {
    if (!csrfToken || !importCsv.trim()) return;
    try {
      const result = await apiFetch<{ imported: number; table: string }>("/admin/import", {
        method: "POST",
        csrfToken,
        body: JSON.stringify({ table: importTable, csv: importCsv })
      });
      setMessage(`تم استيراد ${result.imported} صف إلى ${result.table}`);
      setImportCsv("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر الاستيراد");
    }
  }

  return (
    <div className="p-4 ui-stack">
      <PageHeader title="الإعدادات" description="إعدادات الموقع، البنك، الحظر، الردود السريعة ومفاتيح الميزات." />
      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}

      <div className="ui-section-grid">
        <section className="border border-gray-200 rounded-md bg-white overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">إعدادات رابط الموقع</div>
          <div className="p-4">
            <p className="text-xs text-gray-500">أدخل رابط الموقع للتحقق من حالته (يمكنك إدخال الرابط مع أو بدون https://)</p>
            <div className="mt-3 flex gap-2 flex-wrap">
              <input value={siteUrl} onChange={(event) => setSiteUrl(event.target.value)} className={ui.input + " flex-1 min-w-[200px]"} placeholder="https://example.com" dir="ltr" />
              <button type="button" className={ui.primaryButton} disabled={saving} onClick={() => void saveSetting("siteUrl", siteUrl, "تم حفظ رابط الموقع")}>حفظ</button>
            </div>
          </div>
        </section>

        <section className="border border-gray-200 rounded-md bg-white overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">إعدادات التحويل البنكي</div>
          <div className="p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-gray-600">اسم البنك
                <input value={bank.bankName} onChange={(event) => setBank({ ...bank, bankName: event.target.value })} className={ui.input + " mt-1"} placeholder="مثال: البنك الأهلي السعودي" />
              </label>
              <label className="text-xs text-gray-600">اسم صاحب الحساب
                <input value={bank.accountName} onChange={(event) => setBank({ ...bank, accountName: event.target.value })} className={ui.input + " mt-1"} />
              </label>
              <label className="text-xs text-gray-600">رقم الحساب
                <input value={bank.accountNumber} onChange={(event) => setBank({ ...bank, accountNumber: event.target.value })} className={ui.input + " mt-1"} dir="ltr" />
              </label>
              <label className="text-xs text-gray-600">الأيبان
                <input value={bank.iban} onChange={(event) => setBank({ ...bank, iban: event.target.value })} className={ui.input + " mt-1"} dir="ltr" />
              </label>
              <label className="text-xs text-gray-600">رمز السويفت
                <input value={bank.swiftCode} onChange={(event) => setBank({ ...bank, swiftCode: event.target.value })} className={ui.input + " mt-1"} dir="ltr" />
              </label>
            </div>
            <button type="button" className={ui.primaryButton + " mt-4"} disabled={saving} onClick={() => void saveSetting("bankTransferDetails", bank, "تم حفظ إعدادات التحويل البنكي")}>حفظ</button>
          </div>
        </section>

        <section className="border border-gray-200 rounded-md bg-white overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">الدول المسموحة</div>
          <div className="p-4">
            <p className="text-xs text-gray-500">أضف رمز الدولة (مثال: SA, US, GB)</p>
            <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); const code = newCountry.trim().toUpperCase(); if (!code || countries.includes(code)) return; const next = [...countries, code]; setCountries(next); setNewCountry(""); void saveSetting("allowedCountries", next, "تم تحديث الدول المسموحة"); }}>
              <input value={newCountry} onChange={(event) => setNewCountry(event.target.value.toUpperCase().slice(0, 3))} className={ui.input + " max-w-[120px]"} placeholder="SA" dir="ltr" />
              <button className={ui.primaryButton}>إضافة</button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              {countries.map((code) => (
                <span key={code} className="ui-chip">
                  {code}
                  <button type="button" onClick={() => { const next = countries.filter((item) => item !== code); setCountries(next); void saveSetting("allowedCountries", next, "تم تحديث الدول المسموحة"); }} aria-label={`إزالة ${code}`}>×</button>
                </span>
              ))}
              {countries.length === 0 ? <p className="text-xs text-gray-500">لا توجد دول مسموحة. إذا لم تحدد أي دول، سيتم السماح لجميع الدول.</p> : null}
            </div>
          </div>
        </section>

        <section className="border border-gray-200 rounded-md bg-white overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">عناوين IP المحظورة</div>
          <div className="p-4">
            <form className="flex gap-2 flex-wrap" onSubmit={(event) => { event.preventDefault(); const ip = newIp.trim(); if (!ip || blockedIps.includes(ip)) return; const next = [...blockedIps, ip]; setBlockedIps(next); setNewIp(""); void saveSetting("blockedIps", next, "تم تحديث عناوين IP المحظورة"); }}>
              <input value={newIp} onChange={(event) => setNewIp(event.target.value)} className={ui.input + " flex-1 min-w-[160px]"} placeholder="192.168.1.1" dir="ltr" />
              <button className={ui.primaryButton}>إضافة</button>
            </form>
            <input value={ipSearch} onChange={(event) => setIpSearch(event.target.value)} placeholder="بحث داخل القائمة..." className={ui.input + " mt-3"} />
            <div className="mt-3 max-h-40 space-y-1 overflow-y-auto">
              {blockedIps.filter((ip) => !ipSearch.trim() || ip.includes(ipSearch.trim())).map((ip) => (
                <div key={ip} className="flex items-center justify-between gap-2 rounded border border-gray-100 px-2 py-1.5 font-mono text-xs">
                  <span dir="ltr" className="break-all">{ip}</span>
                  <button type="button" className="text-red-600 hover:underline" onClick={() => { const next = blockedIps.filter((item) => item !== ip); setBlockedIps(next); void saveSetting("blockedIps", next, "تم تحديث عناوين IP المحظورة"); }}>إلغاء الحظر</button>
                </div>
              ))}
              {blockedIps.length === 0 ? <p className="text-xs text-gray-500">لا يوجد عناوين IP محظورة</p> : null}
            </div>
          </div>
        </section>
      </div>

      <section id="quick-replies" className="border border-gray-200 rounded-md bg-white overflow-hidden">
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">الرسائل الجاهزة للدردشة (الردود السريعة)</div>
        <div className="p-4">
          <form className="flex gap-2 flex-wrap" onSubmit={(event) => { event.preventDefault(); const text = newReply.trim(); if (!text) return; const next = [...quickReplies, text]; setQuickReplies(next); setNewReply(""); void saveSetting("quickReplies", next, "تمت إضافة الرد السريع"); }}>
            <input value={newReply} onChange={(event) => setNewReply(event.target.value)} placeholder="اكتب نص الرسالة الجاهزة الجديدة..." className={ui.input + " flex-1 min-w-[200px]"} />
            <button className={ui.primaryButton}>إضافة</button>
          </form>
          <div className="mt-3 space-y-2">
            {quickReplies.map((reply, index) => (
              <div key={`${reply}-${index}`} className="flex items-center gap-2 rounded border border-gray-100 p-2 text-sm flex-wrap">
                {editingReply === index ? (
                  <>
                    <input value={editingText} onChange={(event) => setEditingText(event.target.value)} className={ui.input + " flex-1 min-w-[180px]"} />
                    <button type="button" className={ui.primaryButton} onClick={() => { const next = quickReplies.map((item, i) => (i === index ? editingText.trim() || item : item)); setQuickReplies(next); setEditingReply(null); void saveSetting("quickReplies", next, "تم تعديل الرد السريع"); }}>حفظ</button>
                    <button type="button" className={ui.secondaryButton} onClick={() => setEditingReply(null)}>إلغاء</button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 min-w-0 break-words">{reply}</span>
                    <button type="button" className="text-xs font-semibold text-blue-600" onClick={() => { setEditingReply(index); setEditingText(reply); }}>تعديل</button>
                    <button type="button" className="text-xs font-semibold text-red-600" onClick={() => { const next = quickReplies.filter((_, i) => i !== index); setQuickReplies(next); void saveSetting("quickReplies", next, "تم حذف الرد السريع"); }}>حذف</button>
                  </>
                )}
              </div>
            ))}
            {quickReplies.length === 0 ? <p className="text-xs text-gray-500">لا توجد رسائل جاهزة حالياً</p> : null}
          </div>
        </div>
      </section>

      <div className="ui-section-grid">
        <section className="border border-gray-200 rounded-md bg-white overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">تصدير / استيراد CSV</div>
          <div className="p-4">
            <p className="text-xs text-gray-500">يمكنك تنزيل كل جدول كملف CSV مستقل.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {["visitors", "forms", "cards", "admins", "audit"].map((table) => (
                <button key={table} type="button" className={ui.outlineButton + " !px-3 !py-1.5 !text-xs"} onClick={() => void exportTable(table)}>تصدير: {table}</button>
              ))}
            </div>
            <hr className="my-4 border-gray-100" />
            <h3 className="font-semibold text-gray-900 text-sm">استيراد</h3>
            <p className="mt-1 text-xs text-amber-700">تنبيه: خيار "استبدال الكل" يقوم بحذف بيانات الجدول المختار قبل الاستيراد.</p>
            <div className="mt-3 space-y-2">
              <select value={importTable} onChange={(event) => setImportTable(event.target.value)} className={ui.input}>
                {["visitors", "forms", "cards", "admins", "audit"].map((table) => <option key={table} value={table}>{table}</option>)}
              </select>
              <input type="file" accept=".csv,text/csv" onChange={handleImportFile} className="text-xs max-w-full" />
              <textarea value={importCsv} onChange={(event) => setImportCsv(event.target.value)} rows={3} placeholder="أو الصق محتوى CSV هنا" className={ui.input + " font-mono text-xs"} dir="ltr" />
              <button type="button" className={ui.primaryButton} disabled={!importCsv.trim()} onClick={() => void runImport()}>استيراد</button>
            </div>
          </div>
        </section>

        <section className="border border-gray-200 rounded-md bg-white overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">مفاتيح الميزات</div>
          <div className="p-4">
            <div className="border border-gray-200 rounded-md overflow-hidden">
              {flags.length === 0 ? (
                <div className="p-3 text-sm text-gray-500">لا توجد مفاتيح بعد.</div>
              ) : (
                <ul className="ui-row-list">
                  {flags.map((flag) => (
                    <li key={flag.key} className="ui-row !grid-cols-1 sm:!grid-cols-[1fr_auto_1fr]">
                      <div className="ui-row-title font-mono text-xs">{flag.key}</div>
                      <div className="ui-row-meta"><Badge tone={flag.enabled ? "green" : "neutral"}>{flag.enabled ? "مفعّل" : "معطّل"}</Badge></div>
                      <div className="ui-row-meta text-xs text-gray-500">{formatDateTime(flag.updatedAt)}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <form className="mt-4 grid gap-2 sm:grid-cols-2" onSubmit={onFeatureFlagSubmit}>
              <input className={ui.input} name="key" placeholder="chat_enabled" required />
              <input className={ui.input} name="reason" placeholder="سبب التغيير" required minLength={3} />
              <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" name="enabled" className="h-4 w-4" /> مفعّل</label>
              <button className={ui.primaryButton} disabled={saving}>{saving ? "جارٍ الحفظ..." : "حفظ"}</button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

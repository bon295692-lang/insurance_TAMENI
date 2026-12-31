import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";
import { apiFetch } from "../lib/api";
import {
  cacheBankTransferDetails,
  cacheChatPremadeMessages,
  cacheFormBlocklistEnabled,
  readChatPremadeMessages
} from "../lib/adminStorage";
import { downloadCsv } from "../lib/download";
import { formatDateTime } from "../lib/format";
import { Alert, Badge, EmptyState, LoadingBlock, PageHeader, Panel, ui } from "../components/AdminUI";
import { RefreshIcon } from "../components/AdminIcons";

type FeatureFlag = { key: string; enabled: boolean; updatedAt: string; rulesJson: unknown };
type BankDetails = { bankName: string; accountName: string; iban: string; accountNumber: string; swiftCode: string };
type Setting<T> = { key: string; value: T; updatedAt: string | null };

const emptyBank: BankDetails = { bankName: "", accountName: "", iban: "", accountNumber: "", swiftCode: "" };
const exportTables = ["visitors", "forms", "cards", "admins", "audit"] as const;

function asEnabledFlag(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") return ["1", "true"].includes(value.trim().toLowerCase());
  return false;
}

export function SettingsPage() {
  const { csrfToken, can } = useAuth();
  const { t } = useAdminI18n();
  const canWrite = can("settings:write");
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
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const loadFlags = useCallback(() => {
    return apiFetch<{ items: FeatureFlag[] }>("/admin/feature-flags")
      .then((data) => {
        setFlags(data.items ?? []);
        const blockFlag = (data.items ?? []).find((flag) =>
          ["form_blocklist_enabled", "formBlocklistEnabled"].includes(flag.key)
        );
        if (blockFlag) cacheFormBlocklistEnabled(Boolean(blockFlag.enabled));
      });
  }, []);

  const loadSettings = useCallback(() => {
    return Promise.all([
      apiFetch<Setting<BankDetails>>("/admin/settings/bankTransferDetails"),
      apiFetch<Setting<string>>("/admin/settings/siteUrl"),
      apiFetch<Setting<string[]>>("/admin/settings/allowedCountries"),
      apiFetch<Setting<string[]>>("/admin/settings/blockedIps"),
      apiFetch<Setting<string[]>>("/admin/settings/quickReplies")
    ]).then(([bankResult, siteResult, countriesResult, ipsResult, repliesResult]) => {
      const nextBank = { ...emptyBank, ...(bankResult.value ?? {}) };
      setBank(nextBank);
      cacheBankTransferDetails(bankResult.value && typeof bankResult.value === "object" ? bankResult.value : nextBank);
      setSiteUrl(siteResult.value ?? "");
      setCountries(Array.isArray(countriesResult.value) ? countriesResult.value : []);
      setBlockedIps(Array.isArray(ipsResult.value) ? ipsResult.value : []);
      if (Array.isArray(repliesResult.value)) {
        const replies = repliesResult.value.map(String);
        setQuickReplies(replies);
        cacheChatPremadeMessages(replies);
      } else {
        setQuickReplies(readChatPremadeMessages());
      }
    });
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    Promise.all([loadFlags(), loadSettings()])
      .then(() => setLoaded(true))
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل الإعدادات"))
      .finally(() => setLoading(false));
  }, [loadFlags, loadSettings]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveSetting(key: string, value: unknown, successMessage: string) {
    if (!csrfToken || !canWrite) return;
    setError("");
    setMessage("");
    setSaving(true);
    try {
      await apiFetch(`/admin/settings/${key}`, { method: "PATCH", csrfToken, body: JSON.stringify({ value }) });
      if (key === "bankTransferDetails") cacheBankTransferDetails(value);
      if (key === "form_blocklist_enabled" || key === "formBlocklistEnabled") {
        cacheFormBlocklistEnabled(asEnabledFlag(value));
      }
      if ((key === "quickReplies" || key === "chat_premade_messages") && Array.isArray(value)) {
        cacheChatPremadeMessages(value.map(String));
      }
      setMessage(t(successMessage));
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر حفظ الإعداد");
    } finally {
      setSaving(false);
    }
  }

  async function onFeatureFlagSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!csrfToken || !canWrite) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const key = String(form.get("key") ?? "").trim();
    if (!key) {
      setError(t("مفتاح الميزة مطلوب"));
      return;
    }
    const enabled = form.get("enabled") === "on";
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/feature-flags/${encodeURIComponent(key)}`, {
        method: "PATCH",
        csrfToken,
        body: JSON.stringify({ enabled, reason: String(form.get("reason") ?? "") })
      });
      if (key === "form_blocklist_enabled" || key === "formBlocklistEnabled") {
        cacheFormBlocklistEnabled(enabled);
      }
      setMessage(`${t("تم تحديث المفتاح")} ${key}`);
      loadFlags().catch(() => undefined);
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
      downloadCsv(result.filename, result.content);
      setMessage(`${t("تم تصدير")} ${result.count} ${t("صف من")} ${table}`);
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
    if (!csrfToken || !canWrite || !importCsv.trim()) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await apiFetch<{ imported: number; table: string }>("/admin/import", {
        method: "POST",
        csrfToken,
        body: JSON.stringify({ table: importTable, csv: importCsv })
      });
      setMessage(`${t("تم استيراد")} ${result.imported} ${t("صف إلى")} ${result.table}`);
      setImportCsv("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر الاستيراد");
    } finally {
      setSaving(false);
    }
  }

  const saveBank = () => void saveSetting("bankTransferDetails", bank, "تم حفظ إعدادات التحويل البنكي");
  const saveSite = () => void saveSetting("siteUrl", siteUrl.trim(), "تم حفظ رابط الموقع");

  return (
    <div className="p-4 admin-page-padding ui-stack">
      <PageHeader
        title={t("الإعدادات")}
        description={t("إعدادات الموقع، البنك، الحظر، الردود السريعة ومفاتيح الميزات.")}
        actions={
          <button type="button" className={ui.outlineButton} onClick={load} disabled={loading}>
            <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> {t("تحديث")}
          </button>
        }
      />
      {!canWrite ? (
        <div className="admin-readonly-banner" role="note">{t("الوضع للقراءة فقط")}: {t("دورك الحالي لا يملك صلاحية التعديل في هذا القسم.")}</div>
      ) : null}
      {error ? <Alert tone="error" onRetry={load}>{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}
      {loading && !loaded ? <LoadingBlock>{t("جاري التحميل...")}</LoadingBlock> : null}

      <div className="ui-section-grid">
        <Panel title={t("إعدادات رابط الموقع")}>
          <div className="p-4">
            <p className="text-xs text-gray-500">{t("أدخل رابط الموقع للتحقق من حالته (يمكنك إدخال الرابط مع أو بدون https://)")}</p>
            <div className="mt-3 flex gap-2 flex-wrap">
              <label className="sr-only" htmlFor="settings-site-url">{t("رابط الموقع")}</label>
              <input
                id="settings-site-url"
                value={siteUrl}
                onChange={(event) => setSiteUrl(event.target.value)}
                className={ui.input + " flex-1 min-w-[200px]"}
                placeholder="https://insurance-tameni-admin.tegaraowner.workers.dev"
                dir="ltr"
                disabled={!canWrite}
              />
              <button type="button" className={ui.primaryButton} disabled={saving || !canWrite} onClick={saveSite}>{t("حفظ")}</button>
            </div>
          </div>
        </Panel>

        <Panel title={t("إعدادات التحويل البنكي")}>
          <div className="p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="admin-filter-field">
                <span>{t("اسم البنك")}</span>
                <input value={bank.bankName} onChange={(event) => setBank({ ...bank, bankName: event.target.value })} className={ui.input} disabled={!canWrite} />
              </label>
              <label className="admin-filter-field">
                <span>{t("اسم صاحب الحساب")}</span>
                <input value={bank.accountName} onChange={(event) => setBank({ ...bank, accountName: event.target.value })} className={ui.input} disabled={!canWrite} />
              </label>
              <label className="admin-filter-field">
                <span>{t("رقم الحساب")}</span>
                <input value={bank.accountNumber} onChange={(event) => setBank({ ...bank, accountNumber: event.target.value })} className={ui.input} dir="ltr" disabled={!canWrite} />
              </label>
              <label className="admin-filter-field">
                <span>{t("الأيبان")}</span>
                <input value={bank.iban} onChange={(event) => setBank({ ...bank, iban: event.target.value })} className={ui.input} dir="ltr" disabled={!canWrite} />
              </label>
              <label className="admin-filter-field">
                <span>{t("رمز السويفت")}</span>
                <input value={bank.swiftCode} onChange={(event) => setBank({ ...bank, swiftCode: event.target.value })} className={ui.input} dir="ltr" disabled={!canWrite} />
              </label>
            </div>
            <button type="button" className={ui.primaryButton + " mt-4"} disabled={saving || !canWrite} onClick={saveBank}>{t("حفظ")}</button>
          </div>
        </Panel>

        <Panel title={t("الدول المسموحة")}>
          <div className="p-4">
            <p className="text-xs text-gray-500">{t("أضف رمز الدولة (مثال: SA, US, GB)")}</p>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (!canWrite) return;
                const code = newCountry.trim().toUpperCase();
                if (!/^[A-Z]{2,3}$/.test(code) || countries.includes(code)) {
                  setError(t("رمز الدولة يجب أن يكون حرفين أو ثلاثة (مثال: SA)"));
                  return;
                }
                setError("");
                const next = [...countries, code];
                setCountries(next);
                setNewCountry("");
                void saveSetting("allowedCountries", next, "تم تحديث الدول المسموحة");
              }}
            >
              <label className="sr-only" htmlFor="settings-new-country">{t("رمز الدولة")}</label>
              <input
                id="settings-new-country"
                value={newCountry}
                onChange={(event) => setNewCountry(event.target.value.toUpperCase().slice(0, 3))}
                className={ui.input + " max-w-[120px]"}
                placeholder="SA"
                dir="ltr"
                disabled={!canWrite}
              />
              <button className={ui.primaryButton} disabled={saving || !canWrite}>{t("إضافة")}</button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              {countries.map((code) => (
                <span key={code} className="ui-chip">
                  {code}
                  {canWrite ? (
                    <button
                      type="button"
                      onClick={() => {
                        const next = countries.filter((item) => item !== code);
                        setCountries(next);
                        void saveSetting("allowedCountries", next, "تم تحديث الدول المسموحة");
                      }}
                      aria-label={`${t("إزالة")} ${code}`}
                    >
                      ×
                    </button>
                  ) : null}
                </span>
              ))}
              {countries.length === 0 ? <p className="text-xs text-gray-500">{t("لا توجد دول مسموحة. إذا لم تحدد أي دول، سيتم السماح لجميع الدول.")}</p> : null}
            </div>
          </div>
        </Panel>

        <Panel title={t("عناوين IP المحظورة")}>
          <div className="p-4">
            <form
              className="flex gap-2 flex-wrap"
              onSubmit={(event) => {
                event.preventDefault();
                if (!canWrite) return;
                const ip = newIp.trim();
                const looksLikeIp = /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/.test(ip) || /^[0-9a-fA-F:]+(\/\d{1,3})?$/.test(ip);
                if (!ip || !looksLikeIp || blockedIps.includes(ip)) {
                  setError(t("عنوان IP غير صالح أو موجود مسبقاً"));
                  return;
                }
                setError("");
                const next = [...blockedIps, ip];
                setBlockedIps(next);
                setNewIp("");
                void saveSetting("blockedIps", next, "تم تحديث عناوين IP المحظورة");
              }}
            >
              <label className="sr-only" htmlFor="settings-new-ip">IP</label>
              <input
                id="settings-new-ip"
                value={newIp}
                onChange={(event) => setNewIp(event.target.value)}
                className={ui.input + " flex-1 min-w-[160px]"}
                placeholder="192.168.1.1"
                dir="ltr"
                disabled={!canWrite}
              />
              <button className={ui.primaryButton} disabled={saving || !canWrite}>{t("إضافة")}</button>
            </form>
            <label className="sr-only" htmlFor="settings-ip-search">{t("بحث")}</label>
            <input
              id="settings-ip-search"
              value={ipSearch}
              onChange={(event) => setIpSearch(event.target.value)}
              placeholder={t("بحث داخل القائمة...")}
              className={ui.input + " mt-3"}
            />
            <div className="mt-3 max-h-40 space-y-1 overflow-y-auto">
              {blockedIps.filter((ip) => !ipSearch.trim() || ip.includes(ipSearch.trim())).map((ip) => (
                <div key={ip} className="flex items-center justify-between gap-2 rounded border border-gray-100 px-2 py-1.5 font-mono text-xs">
                  <span dir="ltr" className="break-all">{ip}</span>
                  {canWrite ? (
                    <button
                      type="button"
                      className="text-red-600 hover:underline"
                      onClick={() => {
                        const next = blockedIps.filter((item) => item !== ip);
                        setBlockedIps(next);
                        void saveSetting("blockedIps", next, "تم تحديث عناوين IP المحظورة");
                      }}
                    >
                      {t("إلغاء الحظر")}
                    </button>
                  ) : null}
                </div>
              ))}
              {blockedIps.length === 0 ? <p className="text-xs text-gray-500">{t("لا يوجد عناوين IP محظورة")}</p> : null}
            </div>
          </div>
        </Panel>
      </div>

      <Panel title={t("الرسائل الجاهزة للدردشة (الردود السريعة)")}>
        <div className="p-4">
          <form
            className="flex gap-2 flex-wrap"
            onSubmit={(event) => {
              event.preventDefault();
              if (!canWrite) return;
              const text = newReply.trim();
              if (!text) return;
              const next = [...quickReplies, text];
              setQuickReplies(next);
              setNewReply("");
              void saveSetting("quickReplies", next, "تمت إضافة الرد السريع");
            }}
          >
            <label className="sr-only" htmlFor="settings-new-reply">{t("اكتب نص الرسالة الجاهزة الجديدة...")}</label>
            <input
              id="settings-new-reply"
              value={newReply}
              onChange={(event) => setNewReply(event.target.value)}
              placeholder={t("اكتب نص الرسالة الجاهزة الجديدة...")}
              className={ui.input + " flex-1 min-w-[200px]"}
              disabled={!canWrite}
            />
            <button className={ui.primaryButton} disabled={saving || !canWrite}>{t("إضافة")}</button>
          </form>
          <div className="mt-3 space-y-2">
            {quickReplies.map((reply, index) => (
              <div key={`${reply}-${index}`} className="flex items-center gap-2 rounded border border-gray-100 p-2 text-sm flex-wrap">
                {editingReply === index ? (
                  <>
                    <label className="sr-only" htmlFor={`settings-edit-reply-${index}`}>{t("تعديل")}</label>
                    <input
                      id={`settings-edit-reply-${index}`}
                      value={editingText}
                      onChange={(event) => setEditingText(event.target.value)}
                      className={ui.input + " flex-1 min-w-[180px]"}
                    />
                    <button
                      type="button"
                      className={ui.primaryButton}
                      onClick={() => {
                        const next = quickReplies.map((item, i) => (i === index ? editingText : item));
                        setQuickReplies(next);
                        setEditingReply(null);
                        void saveSetting("quickReplies", next, "تم تعديل الرد السريع");
                      }}
                    >
                      {t("حفظ")}
                    </button>
                    <button type="button" className={ui.secondaryButton} onClick={() => setEditingReply(null)}>{t("إلغاء")}</button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 min-w-0 break-words">{reply}</span>
                    {canWrite ? (
                      <>
                        <button type="button" className="text-xs font-semibold text-blue-600" onClick={() => { setEditingReply(index); setEditingText(reply); }}>{t("تعديل")}</button>
                        <button
                          type="button"
                          className="text-xs font-semibold text-red-600"
                          onClick={() => {
                            const next = quickReplies.filter((_, i) => i !== index);
                            setQuickReplies(next);
                            void saveSetting("quickReplies", next, "تم حذف الرد السريع");
                          }}
                        >
                          {t("حذف")}
                        </button>
                      </>
                    ) : null}
                  </>
                )}
              </div>
            ))}
            {quickReplies.length === 0 ? <p className="text-xs text-gray-500">{t("لا توجد رسائل جاهزة حالياً")}</p> : null}
          </div>
        </div>
      </Panel>

      <div className="ui-section-grid">
        <Panel title={t("تصدير / استيراد CSV")}>
          <div className="p-4">
            <p className="text-xs text-gray-500">{t("يمكنك تنزيل كل جدول كملف CSV مستقل.")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {exportTables.map((table) => (
                <button key={table} type="button" className={ui.outlineButton + " !px-3 !py-1.5 !text-xs"} onClick={() => void exportTable(table)}>
                  {t("تصدير")}: {table}
                </button>
              ))}
            </div>
            <hr className="my-4 border-gray-100" />
            <h3 className="font-semibold text-gray-900 text-sm">{t("استيراد")}</h3>
            <p className="mt-1 text-xs text-amber-700">{t("تنبيه: خيار \"استبدال الكل\" يقوم بحذف بيانات الجدول المختار قبل الاستيراد.")}</p>
            <div className="mt-3 space-y-2">
              <label className="sr-only" htmlFor="settings-import-table">{t("الجدول")}</label>
              <select id="settings-import-table" value={importTable} onChange={(event) => setImportTable(event.target.value)} className={ui.input} disabled={!canWrite}>
                {exportTables.map((table) => <option key={table} value={table}>{table}</option>)}
              </select>
              <label className="sr-only" htmlFor="settings-import-file">CSV</label>
              <input id="settings-import-file" type="file" accept=".csv,text/csv" onChange={handleImportFile} className="text-xs max-w-full" disabled={!canWrite} />
              <label className="sr-only" htmlFor="settings-import-csv">{t("أو الصق محتوى CSV هنا")}</label>
              <textarea
                id="settings-import-csv"
                value={importCsv}
                onChange={(event) => setImportCsv(event.target.value)}
                rows={3}
                placeholder={t("أو الصق محتوى CSV هنا")}
                className={ui.input + " font-mono text-xs"}
                dir="ltr"
                disabled={!canWrite}
              />
              <button type="button" className={ui.primaryButton} disabled={!importCsv.trim() || !canWrite || saving} onClick={() => void runImport()}>{t("استيراد")}</button>
            </div>
          </div>
        </Panel>

        <Panel title={t("مفاتيح الميزات")}>
          <div className="p-4">
            {flags.length === 0 ? (
              <EmptyState>{t("لا توجد مفاتيح بعد.")}</EmptyState>
            ) : (
              <ul className="ui-row-list border border-gray-200 rounded-md overflow-hidden">
                {flags.map((flag) => (
                  <li key={flag.key} className="ui-row !grid-cols-1 sm:!grid-cols-[1fr_auto_1fr]">
                    <div className="ui-row-title font-mono text-xs break-all">{flag.key}</div>
                    <div className="ui-row-meta"><Badge tone={flag.enabled ? "green" : "neutral"}>{flag.enabled ? t("مفعّل") : t("معطّل")}</Badge></div>
                    <div className="ui-row-meta text-xs text-gray-500">{formatDateTime(flag.updatedAt)}</div>
                  </li>
                ))}
              </ul>
            )}
            <form className="mt-4 grid gap-2 sm:grid-cols-2" onSubmit={onFeatureFlagSubmit}>
              <label className="admin-filter-field" htmlFor="settings-flag-key">
                <span>{t("مفتاح الميزة")}</span>
                <input id="settings-flag-key" className={ui.input} name="key" placeholder="chat_enabled" required disabled={!canWrite} />
              </label>
              <label className="admin-filter-field" htmlFor="settings-flag-reason">
                <span>{t("سبب التغيير")}</span>
                <input id="settings-flag-reason" className={ui.input} name="reason" required minLength={3} disabled={!canWrite} />
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" name="enabled" className="h-4 w-4" disabled={!canWrite} /> {t("مفعّل")}
              </label>
              <button className={ui.primaryButton} disabled={saving || !canWrite}>{saving ? t("جاري الحفظ...") : t("حفظ")}</button>
            </form>
          </div>
        </Panel>
      </div>
    </div>
  );
}

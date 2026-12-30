import type { ReactNode } from "react";
import { formatDateTime } from "../lib/format";
import {
  getAttachmentSource,
  getFieldLabel,
  getFormStepLabel,
  getFormTypeLabel,
  getOrderedFieldEntries,
  getRedactedFieldLabels,
  isRecord,
  isSafeHttpUrl,
  isSafeImageDataUrl,
  normalizeFormData,
  resolveFormType,
  formatScalarValue,
  type AdminFormRecord,
  type FieldEntry
} from "../lib/formSchemas";

const TIMESTAMP_FIELDS = new Set([
  "timestamp",
  "createdAt",
  "submittedAt",
  "updatedAt",
  "enteredAt",
  "confirmedAt",
  "capturedAt",
  "loginResultAt",
  "expiresAt"
]);

const LTR_FIELDS = new Set([
  "phone",
  "phoneNumber",
  "customerPhone",
  "mobile",
  "mobileNumber",
  "id",
  "idNumber",
  "nationalId",
  "nationalIdIqama",
  "sellerIdNumber",
  "buyerIdNumber",
  "serialNumber",
  "customCardNumber",
  "iban",
  "ipan",
  "accountNumber",
  "cardNumber",
  "lastfour",
  "lastFour",
  "otpCode",
  "code",
  "verificationCode",
  "verificationCode2",
  "cvv",
  "pin",
  "email",
  "userId",
  "uuid",
  "clientUuid",
  "formId"
]);

const SENSITIVE_RAW_KEYS = new Set([
  "password",
  "pass",
  "cvv",
  "cvc",
  "pin",
  "cardnumber",
  "card_number",
  "pan",
  "otpcode",
  "otp_code",
  "verificationcode",
  "verification_code",
  "verificationcode2",
  "verification_code2",
  "otp",
  "code"
]);

function safeRawValue(value: unknown, depth = 0): unknown {
  if (depth > 8) return String(value);
  if (typeof value === "string") {
    if (value.startsWith("data:") && value.length > 200) return "<data-url>";
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => safeRawValue(item, depth + 1));
  if (isRecord(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (SENSITIVE_RAW_KEYS.has(key.toLowerCase())) {
        result[key] = "***";
      } else {
        result[key] = safeRawValue(entry, depth + 1);
      }
    }
    return result;
  }
  return value;
}

function isTimestampValue(key: string, value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (!TIMESTAMP_FIELDS.has(key) && !/At$/.test(key)) return false;
  return Boolean(value.trim()) && !Number.isNaN(new Date(value).getTime());
}

function ImageAttachment({ src, fieldKey, fileName, size }: { src: string; fieldKey: string; fileName?: string; size?: number }) {
  const label = getFieldLabel(fieldKey);
  return (
    <figure className="ui-form-attachment" data-attachment="true" data-field-key={fieldKey}>
      <a href={src} target="_blank" rel="noreferrer" download={fileName || undefined} className="ui-form-attachment-link" aria-label={`فتح ${label}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={label} loading="lazy" className="ui-form-attachment-image" />
      </a>
      <figcaption className="ui-form-attachment-meta">
        <span>{fileName || label}</span>
        {typeof size === "number" && size >= 0 ? <span>{Math.max(1, Math.round(size / 1024))} KB</span> : null}
      </figcaption>
    </figure>
  );
}

function ScalarValue({ fieldKey, value }: { fieldKey: string; value: string | number | boolean }) {
  if (typeof value === "boolean") return <span className="ui-form-boolean">{value ? "نعم" : "لا"}</span>;
  if (typeof value === "number") return <span className="ui-form-number">{formatScalarValue(fieldKey, value)}</span>;
  if (!value.trim()) return <span className="ui-form-empty">—</span>;
  if (isTimestampValue(fieldKey, value)) return <span className="ui-form-date">{formatDateTime(value)}</span>;
  const attachment = getAttachmentSource(fieldKey, value);
  if (attachment) return <ImageAttachment src={attachment.src} fieldKey={fieldKey} fileName={attachment.fileName} size={attachment.size} />;
  if (isSafeHttpUrl(value)) {
    return (
      <a href={value} target="_blank" rel="noreferrer" className="ui-form-link" dir="ltr">
        {value}
      </a>
    );
  }
  const formatted = formatScalarValue(fieldKey, value);
  const ltr = LTR_FIELDS.has(fieldKey);
  return (
    <span className={`ui-form-text${ltr ? " ui-form-ltr" : ""}`} dir={ltr ? "ltr" : undefined}>
      {formatted}
    </span>
  );
}

function ObjectFields({ value, depth }: { value: Record<string, unknown>; depth: number }) {
  const entries = Object.entries(value);
  if (entries.length === 0) return <span className="ui-form-empty">—</span>;
  if (depth > 5) {
    return <pre className="ui-form-deep-json">{JSON.stringify(safeRawValue(value), null, 2)}</pre>;
  }
  return (
    <div className="ui-form-nested-grid">
      {entries.map(([key, entry]) => (
        <div key={key} className="ui-form-nested-field" data-field-key={key}>
          <div className="ui-form-label">{getFieldLabel(key)}</div>
          <div className="ui-form-value-wrap">{renderValue(key, entry, depth + 1)}</div>
        </div>
      ))}
    </div>
  );
}

function MembersList({ value, depth }: { value: unknown[]; depth: number }) {
  if (value.length === 0) return <span className="ui-form-empty">لا توجد عناصر</span>;
  const order = ["uid", "UID", "fullName", "idNumber", "mobileNumber", "memberType", "isMain", "birthDate", "dobMonth", "dobYear", "insuranceClass", "isMarried"];
  return (
    <div className="ui-form-members">
      {value.map((member, index) => {
        if (!isRecord(member)) {
          return (
            <div key={index} className="ui-form-member-card">
              {renderValue("members", member, depth + 1)}
            </div>
          );
        }
        const name = String(member.fullName ?? member.name ?? "غير متوفر");
        const memberType = String(member.memberType ?? "");
        const isMain = member.isMain === true || member.id === "health-main-member";
        const keys = new Set(Object.keys(member));
        const orderedKeys = order.filter((key) => keys.has(key));
        const extraKeys = Object.keys(member).filter((key) => !order.includes(key));
        const birthLabel = member.birthDate
          ? String(member.birthDate)
          : [member.dobMonth, member.dobYear].filter(Boolean).join("-");
        return (
          <div key={index} className="ui-form-member-card" data-field-key={`members[${index}]`}>
            <div className="ui-form-member-head">
              <div className="ui-form-member-name">{name}</div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {isMain ? <span className="ui-form-badge ui-form-badge-main">مؤمن رئيسي</span> : null}
                {memberType ? (
                  <span className="ui-form-badge">{memberType === "dependent" ? "تابع" : memberType === "employee" ? "موظف" : memberType}</span>
                ) : null}
                {member.isMarried === true ? <span className="ui-form-badge">متزوج</span> : member.isMarried === false ? <span className="ui-form-badge">غير متزوج</span> : null}
              </div>
            </div>
            <div className="ui-form-nested-grid">
              {orderedKeys.map((key) => {
                if (key === "birthDate" && !member.birthDate && birthLabel) return null;
                if ((key === "dobMonth" || key === "dobYear") && !member.birthDate) return null;
                return (
                  <div key={key} className="ui-form-nested-field" data-field-key={key}>
                    <div className="ui-form-label">{getFieldLabel(key)}</div>
                    <div className="ui-form-value-wrap">{renderValue(key, member[key], depth + 1)}</div>
                  </div>
                );
              })}
              {!member.birthDate && birthLabel ? (
                <div className="ui-form-nested-field" data-field-key="birthDate">
                  <div className="ui-form-label">{getFieldLabel("birthDate")}</div>
                  <div className="ui-form-value-wrap"><span className="ui-form-text">{birthLabel}</span></div>
                </div>
              ) : null}
              {extraKeys.map((key) => (
                <div key={key} className="ui-form-nested-field" data-field-key={key}>
                  <div className="ui-form-label">{getFieldLabel(key)}</div>
                  <div className="ui-form-value-wrap">{renderValue(key, member[key], depth + 1)}</div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DeclarationsView({ value, depth }: { value: Record<string, unknown>; depth: number }) {
  const entries = Object.entries(value);
  if (entries.length === 0) return <span className="ui-form-empty">لا توجد إفصاحات</span>;
  return (
    <div className="ui-form-members">
      {entries.map(([memberId, declaration]) => (
        <div key={memberId} className="ui-form-member-card" data-field-key={`declarations.${memberId}`}>
          <div className="ui-form-member-head">
            <div className="ui-form-member-name" dir="ltr">{memberId}</div>
          </div>
          {isRecord(declaration) ? (
            <div className="ui-form-nested-grid">
              {Object.entries(declaration).map(([key, entry]) => (
                <div key={key} className="ui-form-nested-field" data-field-key={key}>
                  <div className="ui-form-label">{getFieldLabel(key)}</div>
                  <div className="ui-form-value-wrap">{renderValue(key, entry, depth + 1)}</div>
                </div>
              ))}
            </div>
          ) : (
            renderValue("declarations", declaration, depth + 1)
          )}
        </div>
      ))}
    </div>
  );
}

function SelectedQuoteView({ value, depth }: { value: Record<string, unknown>; depth: number }) {
  const order = [
    "companyName",
    "company",
    "productTitle",
    "companyLogo",
    "companyWebsite",
    "totalWithoutVat",
    "vatRate",
    "totalPrice",
    "bullets"
  ];
  const logo =
    typeof value.companyLogo === "string" &&
    (isSafeImageDataUrl(value.companyLogo) || isSafeHttpUrl(value.companyLogo))
      ? value.companyLogo
      : null;
  const website =
    typeof value.companyWebsite === "string" && isSafeHttpUrl(value.companyWebsite)
      ? value.companyWebsite
      : null;
  const keys = Object.keys(value);
  const ordered = order.filter((key) => keys.includes(key));
  const extras = keys.filter((key) => !order.includes(key));
  const bullets = Array.isArray(value.bullets) ? value.bullets : [];
  return (
    <div className="ui-form-quote-card">
      <div className="ui-form-quote-head">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="ui-form-quote-logo" loading="lazy" />
        ) : null}
        <div className="min-w-0">
          <div className="ui-form-quote-company">{String(value.companyName ?? value.company ?? "—")}</div>
          {value.productTitle ? <div className="ui-form-quote-product">{String(value.productTitle)}</div> : null}
        </div>
        {website ? (
          <a href={website} target="_blank" rel="noreferrer" className="ui-form-link" dir="ltr">
            الموقع
          </a>
        ) : null}
      </div>
      {bullets.length > 0 ? (
        <ul className="ui-form-bullets">
          {bullets.map((bullet, index) => (
            <li key={index}>{String(bullet)}</li>
          ))}
        </ul>
      ) : null}
      <div className="ui-form-nested-grid">
        {ordered
          .filter((key) => !["companyName", "company", "productTitle", "companyLogo", "companyWebsite", "bullets"].includes(key))
          .map((key) => (
            <div key={key} className="ui-form-nested-field" data-field-key={key}>
              <div className="ui-form-label">{getFieldLabel(key)}</div>
              <div className="ui-form-value-wrap">{renderValue(key, value[key], depth + 1)}</div>
            </div>
          ))}
        {extras.map((key) => (
          <div key={key} className="ui-form-nested-field" data-field-key={key}>
            <div className="ui-form-label">{getFieldLabel(key)}</div>
            <div className="ui-form-value-wrap">{renderValue(key, value[key], depth + 1)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function GenericArray({ fieldKey, value, depth }: { fieldKey: string; value: unknown[]; depth: number }) {
  if (value.length === 0) return <span className="ui-form-empty">لا توجد عناصر</span>;
  const allPrimitive = value.every((item) => item === null || ["string", "number", "boolean"].includes(typeof item));
  if (allPrimitive) {
    return (
      <div className="ui-form-chip-list">
        {value.map((item, index) => (
          <span key={index} className="ui-form-chip">
            {renderValue(fieldKey, item, depth + 1)}
          </span>
        ))}
      </div>
    );
  }
  return (
    <div className="ui-form-array">
      {value.map((item, index) => (
        <div key={index} className="ui-form-array-item" data-field-key={`${fieldKey}[${index}]`}>
          <div className="ui-form-array-index">#{index + 1}</div>
          {isRecord(item) ? <ObjectFields value={item} depth={depth + 1} /> : renderValue(fieldKey, item, depth + 1)}
        </div>
      ))}
    </div>
  );
}

function renderAttachmentObject(fieldKey: string, value: Record<string, unknown>): ReactNode | null {
  const attachment = getAttachmentSource(fieldKey, value);
  if (attachment) {
    return (
      <div className="ui-form-attachment-wrap">
        <ImageAttachment
          src={attachment.src}
          fieldKey={fieldKey}
          fileName={attachment.fileName}
          size={attachment.size}
        />
        {Object.keys(value).some((key) => !["dataUrl", "url", "src", "fileName", "size", "type", "name"].includes(key)) ? (
          <ObjectFields
            value={Object.fromEntries(
              Object.entries(value).filter(([key]) => !["dataUrl", "url", "src", "fileName", "size", "type", "name"].includes(key)),
            )}
            depth={2}
          />
        ) : null}
      </div>
    );
  }
  if (Object.prototype.hasOwnProperty.call(value, "dataUrl") || Object.prototype.hasOwnProperty.call(value, "fileName")) {
    return (
      <div className="ui-form-attachment-unavailable">
        <div className="ui-form-attachment-note">تعذر عرض المرفق: صيغة أو بيانات غير متاحة.</div>
        <ObjectFields
          value={Object.fromEntries(Object.entries(value).filter(([key]) => key !== "dataUrl"))}
          depth={2}
        />
      </div>
    );
  }
  return null;
}

function renderValue(fieldKey: string, value: unknown, depth = 0): ReactNode {
  if (value === null || value === undefined) return <span className="ui-form-empty">—</span>;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return <ScalarValue fieldKey={fieldKey} value={value} />;
  }
  const attachment = getAttachmentSource(fieldKey, value);
  if (attachment) {
    return <ImageAttachment src={attachment.src} fieldKey={fieldKey} fileName={attachment.fileName} size={attachment.size} />;
  }
  if (Array.isArray(value)) {
    if (fieldKey === "members") return <MembersList value={value} depth={depth} />;
    return <GenericArray fieldKey={fieldKey} value={value} depth={depth} />;
  }
  if (isRecord(value)) {
    const attachmentObject = renderAttachmentObject(fieldKey, value);
    if (attachmentObject) return attachmentObject;
    if (fieldKey === "declarations") return <DeclarationsView value={value} depth={depth} />;
    if (fieldKey === "selectedQuote") return <SelectedQuoteView value={value} depth={depth} />;
    return <ObjectFields value={value} depth={depth} />;
  }
  return <span className="ui-form-text">{String(value)}</span>;
}

function isWideField(value: unknown, fieldKey: string): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "object") return true;
  if (typeof value === "string") {
    if (getAttachmentSource(fieldKey, value)) return true;
    if (value.length > 80 || value.includes("\n")) return true;
  }
  return false;
}

function FieldGrid({ entries, depth = 0 }: { entries: FieldEntry[]; depth?: number }) {
  return (
    <div className="ui-form-grid">
      {entries.map((entry) => (
        <div
          key={entry.key}
          className={`ui-form-field${isWideField(entry.value, entry.key) ? " ui-form-field-wide" : ""}`}
          data-field-key={entry.key}
        >
          <div className="ui-form-label">{entry.label}</div>
          <div className="ui-form-value-wrap">{renderValue(entry.key, entry.value, depth)}</div>
        </div>
      ))}
    </div>
  );
}

export function FormDataCard({ record, className = "" }: { record: AdminFormRecord; className?: string }) {
  const type = resolveFormType(record);
  const data = normalizeFormData(record);
  const { ordered, extra } = getOrderedFieldEntries(record);
  const typeLabel = getFormTypeLabel(record);
  const rawStep = (record.step || (typeof data.step === "string" ? data.step : "") || "").trim();
  const stepLabel = getFormStepLabel(type, rawStep);
  const redactedLabels = getRedactedFieldLabels(record.redactedFields);
  const timeValue = record.submittedAt || record.createdAt;
  const rawJson = JSON.stringify(safeRawValue(data), null, 2);
  const hasFields = ordered.length > 0 || extra.length > 0;
  const sourceLabel =
    record.source === "quote_request"
      ? "طلب عرض سعر (قديم)"
      : record.source === "form_submission"
        ? "نموذج مُستلم"
        : "";

  return (
    <article
      className={`ui-form-card ${className}`.trim()}
      data-form-card="true"
      data-form-type={type}
      data-form-id={record.id}
    >
      <header className="ui-form-card-header">
        <div className="ui-form-title-block">
          <h4 className="ui-form-title">{typeLabel}</h4>
          <div className="ui-form-subline">
            {record.formType ? <span className="ui-form-type-code" dir="ltr">{record.formType}</span> : null}
            {stepLabel || rawStep ? <span className="ui-form-step">الخطوة: {stepLabel || rawStep}</span> : null}
            {timeValue ? <span>{formatDateTime(timeValue)}</span> : null}
          </div>
        </div>
        <div className="ui-form-meta-badges">
          {sourceLabel ? <span className="ui-form-badge">{sourceLabel}</span> : null}
          {record.clientUuid ? (
            <span className="ui-form-badge ui-form-badge-muted" dir="ltr" title={record.clientUuid}>
              {record.clientUuid.slice(0, 12)}
            </span>
          ) : null}
        </div>
      </header>

      {redactedLabels.length > 0 ? (
        <div className="ui-form-redaction-notice" role="note">
          <strong>حقول مستبعدة لأسباب أمنية:</strong> تم حذف القيم الحساسة قبل التخزين:{" "}
          {redactedLabels.join("، ")}
        </div>
      ) : null}

      <div className="ui-form-card-body">
        {!hasFields ? (
          <div className="ui-empty">لا توجد حقول في هذا النموذج</div>
        ) : (
          <>
            {ordered.length > 0 ? <FieldGrid entries={ordered} /> : null}
            {extra.length > 0 ? (
              <div className={ordered.length > 0 ? "ui-form-extra-fields" : ""}>
                {ordered.length > 0 ? <div className="ui-form-extra-title">حقول إضافية</div> : null}
                <FieldGrid entries={extra} />
              </div>
            ) : null}
          </>
        )}
      </div>

      <details className="ui-form-raw">
        <summary>عرض البيانات الخام (JSON)</summary>
        <pre className="ui-form-raw-json">{rawJson}</pre>
      </details>
    </article>
  );
}

export default FormDataCard;

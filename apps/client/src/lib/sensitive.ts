/**
 * Client-side privacy helpers.
 *
 * Sensitive values (card data, credentials, OTP/PIN, face/receipt images and
 * IBANs) must never be persisted to browser storage or sent in analytics/form
 * payloads. They may exist transiently in component state for the local UI
 * simulation, but are redacted before capture/transport/storage.
 */

export const SENSITIVE_STORAGE_KEYS = new Set([
  "taam_form_outbox",
  "nafath-iam-session-v1",
  "nafath_verification_code",
  "taam_phone_number",
  "taam_national_id",
  "taam_nationality",
  "taam_phone_verification",
  "taam_birthdate",
  "taam_chat_messages",
  "healthStep1",
  "healthDeclarations",
  "healthMembers",
  "motorAppData",
  "bookingData",
  "bookingUpdates",
  "taam_blocked_payments",
  "taam_used_receipts",
]);

const SENSITIVE_KEY_RE =
  /(card.?number|\bpan\b|\bcvv\b|\bcvc\b|security.?code|cardholder|expiry|password|passcode|\bpin\b|\botp\b|otpcode|verificationcode|faceimage|faceimageb64|selfie|receiptimage|receiptdata|dataurl|\biban\b|iamtoken|accesstoken|refreshtoken)/i;

export function isSensitiveStorageKey(key: string): boolean {
  return SENSITIVE_STORAGE_KEYS.has(key) || SENSITIVE_KEY_RE.test(key);
}

export function isSensitiveFieldKey(key: string): boolean {
  if (/^(receipt|attachment)$/i.test(key)) return true;
  return SENSITIVE_KEY_RE.test(key);
}

function digits(value: string): string {
  return value.replace(/\D/g, "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function sanitizeReceipt(value: unknown): unknown {
  if (typeof value === "string") {
    return value.startsWith("data:") ? "[redacted]" : value;
  }
  if (!isRecord(value)) return undefined;
  const safe: Record<string, unknown> = {};
  if (typeof value.fileName === "string") safe.fileName = value.fileName.slice(0, 120);
  if (typeof value.name === "string") safe.name = value.name.slice(0, 120);
  if (typeof value.size === "number" && Number.isFinite(value.size)) safe.size = value.size;
  if (typeof value.type === "string") safe.type = value.type.slice(0, 80);
  safe.redacted = true;
  return safe;
}

/**
 * Return a deep copy of form data with sensitive values removed and useful
 * non-sensitive summaries retained (last 4 digits, receipt metadata, markers).
 */
export function sanitizeFormData(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  let redacted = false;

  for (const [key, value] of Object.entries(input)) {
    if (key === "cardNumber" || key === "pan") {
      if (typeof value === "string") {
        const last4 = digits(value).slice(-4);
        if (last4) out.cardLast4 = last4;
      }
      redacted = true;
      continue;
    }
    if (key === "receipt" || key === "receiptImage") {
      const safe = sanitizeReceipt(value);
      if (safe !== undefined) out[key === "receiptImage" ? "receipt" : key] = safe;
      redacted = true;
      continue;
    }
    if (key === "faceImageB64" || key === "faceImage" || key === "selfieImage") {
      out.faceCaptured = true;
      redacted = true;
      continue;
    }
    if (key === "iban" || key === "ipan") {
      if (typeof value === "string" && value.trim()) out.ibanLast4 = value.trim().slice(-4);
      redacted = true;
      continue;
    }
    if (key === "password" || key === "passcode" || key === "pin" || key === "otp" || key === "otpCode" || key === "verificationCode" || key === "cvv" || key === "cvc" || key === "securityCode" || key === "expiryMonth" || key === "expiryYear" || key === "cardExpiry" || key === "token" || key === "iamToken") {
      redacted = true;
      continue;
    }
    if (key === "cardholderName") {
      redacted = true;
      continue;
    }
    if (isSensitiveFieldKey(key)) {
      redacted = true;
      continue;
    }
    if (Array.isArray(value)) {
      out[key] = value.map((item) => (isRecord(item) ? sanitizeFormData(item) : item));
      continue;
    }
    if (isRecord(value)) {
      out[key] = sanitizeFormData(value);
      continue;
    }
    out[key] = value;
  }

  if (redacted) out.credentialsRedacted = true;
  return out;
}

/** Deep-copy arbitrary values with sensitive keys removed for logs/history. */
export function sanitizeForHistory(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeForHistory);
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (isSensitiveFieldKey(key)) continue;
    out[key] = sanitizeForHistory(item);
  }
  return out;
}

/** Remove sensitive fields from a top-level record (e.g., socket payload). */
export function sanitizeFormPayload(payload: unknown): unknown {
  if (!isRecord(payload)) return payload;
  if (isRecord(payload.formData)) {
    return { ...payload, formData: sanitizeFormData(payload.formData) };
  }
  return sanitizeFormData(payload);
}

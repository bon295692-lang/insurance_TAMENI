/**
 * Server-side redaction for client form payloads.
 *
 * Raw card numbers, CVVs, PINs, passwords and OTP codes must never be stored
 * in the database or returned to admin clients. Redacted field names are
 * retained as metadata so the admin UI can explain that data was withheld.
 */
export const REDACTED_FORM_KEYS = new Set([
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

export const MAX_FORM_DATA_BYTES = 8 * 1024 * 1024;

export interface RedactionResult {
  formData: Record<string, unknown>;
  redactedFields: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function valueForRedaction(value: unknown, path: string, redacted: string[], derived: { last4?: string }): unknown {
  if (Array.isArray(value)) {
    return value.map((item, index) => valueForRedaction(item, `${path}[${index}]`, redacted, derived));
  }
  if (!isRecord(value)) return value;

  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    const childPath = path ? `${path}.${key}` : key;
    const normalizedKey = key.toLowerCase();
    if (REDACTED_FORM_KEYS.has(normalizedKey)) {
      if (normalizedKey === "cardnumber" || normalizedKey === "card_number" || normalizedKey === "pan") {
        const digits = typeof entry === "string" ? entry.replace(/\D/g, "") : "";
        if (digits.length >= 4) derived.last4 = digits.slice(-4);
      }
      redacted.push(childPath);
      continue;
    }
    result[key] = valueForRedaction(entry, childPath, redacted, derived);
  }
  return result;
}

export function redactFormData(input: Record<string, unknown>): RedactionResult {
  const redacted: string[] = [];
  const derived: { last4?: string } = {};
  const formData = valueForRedaction(input, "", redacted, derived) as Record<string, unknown>;

  if (derived.last4 && typeof formData.lastfour !== "string" && typeof formData.lastFour !== "string") {
    formData.lastfour = derived.last4;
  }

  const uniqueRedacted = Array.from(new Set(redacted)).sort();
  return { formData, redactedFields: uniqueRedacted };
}

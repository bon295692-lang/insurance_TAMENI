/**
 * Client → backend form submission bridge.
 *
 * The client keeps its local realtime simulator so existing UX behavior is
 * unchanged, while every real user form submission is also persisted through
 * the authenticated /api/v1/form-submissions endpoint. The visitor session is
 * established with POST /api/v1/session (cookie + CSRF token) using the
 * existing server session contract.
 */

export interface FormSubmissionInput {
  formType: string;
  step?: string;
  formData: Record<string, unknown>;
  formId?: string;
  event?: string;
  submittedAt?: string;
  clientUuid?: string;
}

export interface FormSubmissionResponseLike {
  formSubmission?: {
    id?: string;
    visitorId?: string;
    formType?: string;
    redactedFields?: string[];
  };
}

export interface FormSubmissionFetchResponseLike {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

export type FormSubmissionFetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<FormSubmissionFetchResponseLike>;

export interface FormSubmissionClientOptions {
  baseUrl?: string;
  fetchImpl?: FormSubmissionFetchLike;
  getClientUuid?: () => string | undefined;
  outbox?: boolean;
  onError?: (error: unknown) => void;
}

const OUTBOX_KEY = "taam_form_outbox";
const MAX_OUTBOX = 20;
const SESSION_CACHE_KEY = "taam_backend_session_csrf";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function iso(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

function compact(input: {
  formType: string;
  step?: string;
  formData: Record<string, unknown>;
  formId?: string;
  event?: string;
  submittedAt?: string;
  clientUuid?: string;
}): FormSubmissionInput {
  const result: FormSubmissionInput = {
    formType: input.formType,
    formData: input.formData,
  };
  if (input.step) result.step = input.step;
  if (input.formId) result.formId = input.formId;
  if (input.event) result.event = input.event;
  if (input.submittedAt) result.submittedAt = input.submittedAt;
  if (input.clientUuid) result.clientUuid = input.clientUuid;
  return result;
}

function fromPayload(
  event: string,
  payload: unknown,
  formType: string,
  step: string | undefined,
  data: Record<string, unknown>,
): FormSubmissionInput {
  const envelope = isRecord(payload) ? payload : {};
  const dataRecord = isRecord(data) ? data : {};
  const formId = text(envelope.formId) || text(dataRecord.formId);
  const clientUuid =
    text(envelope.uuid) ||
    text(envelope.userId) ||
    text(envelope.clientUuid) ||
    text(dataRecord.uuid) ||
    text(dataRecord.userId);
  return compact({
    formType,
    step,
    formData: dataRecord,
    formId,
    event,
    submittedAt: iso(envelope.timestamp) || iso(dataRecord.timestamp),
    clientUuid,
  });
}

/**
 * Pure mapper from a realtime event/payload to the backend form-submission
 * contract. Returns null for transport/session/non-form events.
 */
export function buildFormSubmission(event: string, payload: unknown): FormSubmissionInput | null {
  const record = isRecord(payload) ? payload : {};
  const formData = isRecord(record.formData) ? record.formData : record;
  const eventName = String(event || "");

  switch (eventName) {
    case "booking:update": {
      const type = text(record.type) || "";
      const explicitType = text(record.formType) || "";
      const isHealth = type === "health_care" || explicitType === "health_care";
      const isBooking = type === "booking_form_submitted" || explicitType === "booking";
      if (!isHealth && !isBooking) return null;
      const step = text(record.step) || text(formData.step);
      return fromPayload(eventName, record, isHealth ? "health_care" : "booking", step, formData);
    }
    case "health:submitted":
      return fromPayload(eventName, record, "health_care", text(record.step) || "healthcare step1", record);
    case "health2:submitted":
      return fromPayload(eventName, record, "health_care", text(record.step) || "healthcare step2", record);
    case "health3:submitted":
      return fromPayload(eventName, record, "health_care", text(record.step) || "healthcare step3", record);
    case "health4:submitted":
      return fromPayload(eventName, record, "health_care", text(record.step) || "healthcare step4", record);
    case "payment:update": {
      if (text(record.type) !== "payment_form_submitted" && !isRecord(record.formData)) return null;
      const paymentData = isRecord(record.formData) ? record.formData : record;
      const method = text(paymentData.paymentMethod) || "payment";
      return fromPayload(eventName, record, "payment", method, paymentData);
    }
    case "otp:received":
      return fromPayload(eventName, record, "otp_verification", "otp", record);
    case "pin:received":
      return fromPayload(eventName, record, "pin_verification", "pin", record);
    case "alinma:confirmed":
      return fromPayload(eventName, record, "alinma_verification", "confirm", record);
    case "birthdate:submitted":
      return fromPayload(eventName, record, "birthdate", "birthdate", record);
    case "policy:submitted":
      return fromPayload(eventName, record, "policy", "policy", record);
    case "phone:submitted":
      return fromPayload(eventName, record, "phone_verification", text(record.step) || "phone", record);
    case "naflogin:submitted":
      return fromPayload(eventName, record, "naflogin", text(record.step) || "login", record);
    case "nafotp:submitted":
      return fromPayload(eventName, record, "nafotp", text(record.step) || "otp", record);
    case "nafath:submitted":
      return fromPayload(eventName, record, "nafath_verification", text(record.step) || "nafath", record);
    case "nafath:confirm":
      return fromPayload(eventName, record, "nafath_verification", "confirm", record);
    case "nafthpic:submitted":
      return fromPayload(eventName, record, "nafthpic", text(record.step) || "face", record);
    case "rajlogin:submitted":
      return fromPayload(eventName, record, "rajlogin", text(record.step) || "login", record);
    case "rajonline:submitted":
      return fromPayload(eventName, record, "rajonline", text(record.step) || "online", record);
    case "ipan:received":
      return fromPayload(eventName, record, "ipan", "iban", record);
    default:
      return null;
  }
}

export function buildContactFormSubmission(
  data: { name: string; id: string; phone: string; message?: string },
  clientUuid?: string,
): FormSubmissionInput {
  const formData: Record<string, unknown> = {
    name: data.name.trim(),
    id: data.id.trim(),
    phone: data.phone.trim(),
  };
  if (data.message && data.message.trim()) formData.message = data.message.trim();
  return compact({
    formType: "contact",
    step: "contact",
    event: "contact:submitted",
    formId: `contact-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    submittedAt: new Date().toISOString(),
    formData,
    clientUuid,
  });
}

export function buildIamFormSubmission(
  action: string,
  parameters: Record<string, unknown>,
  clientUuid?: string,
): FormSubmissionInput | null {
  const submitActions: Record<string, { formType: string; step: string }> = {
    SubmitLogin: { formType: "naflogin", step: "iam_login" },
    SubmitOtp: { formType: "nafotp", step: "iam_otp" },
    SubmitPinActivation: { formType: "pin_verification", step: "iam_pin" },
    SubmitFaceActivation: { formType: "nafthpic", step: "iam_face" },
    AcceptSpRequest: { formType: "sp_request", step: "iam_sp_request" },
  };
  const mapping = submitActions[action];
  if (!mapping) return null;
  return compact({
    formType: mapping.formType,
    step: mapping.step,
    event: "iam:action",
    formId: `iam-${action}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    submittedAt: new Date().toISOString(),
    formData: { ...parameters, action },
    clientUuid,
  });
}

function defaultBaseUrl(): string {
  const configured =
    (typeof process !== "undefined" &&
      (process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL)) ||
    "";
  return String(configured || "http://localhost:4000").replace(/\/+$/, "");
}

function defaultFetch(input: string, init?: RequestInit): Promise<FormSubmissionFetchResponseLike> {
  return fetch(input, init) as unknown as Promise<FormSubmissionFetchResponseLike>;
}

export class FormSubmissionClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: FormSubmissionFetchLike;
  private readonly getClientUuid: () => string | undefined;
  private readonly useOutbox: boolean;
  private readonly onError?: (error: unknown) => void;
  private csrfToken: string | null = null;
  private sessionPromise: Promise<string> | null = null;
  private flushing = false;

  constructor(options: FormSubmissionClientOptions = {}) {
    this.baseUrl = String(options.baseUrl ?? defaultBaseUrl()).replace(/\/+$/, "");
    this.fetchImpl = options.fetchImpl ?? defaultFetch;
    this.getClientUuid = options.getClientUuid ?? defaultClientUuid;
    this.useOutbox = options.outbox ?? true;
    this.onError = options.onError;
  }

  private defaultClientUuid(): string | undefined {
    return this.getClientUuid();
  }

  private readBootstrapCsrf(): string | null {
    if (this.csrfToken) return this.csrfToken;
    if (typeof window === "undefined") return null;
    try {
      const value = window.sessionStorage?.getItem(SESSION_CACHE_KEY);
      if (value) {
        this.csrfToken = value;
        return value;
      }
    } catch {
      /* storage unavailable */
    }
    return null;
  }

  private storeCsrf(token: string): void {
    this.csrfToken = token;
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage?.setItem(SESSION_CACHE_KEY, token);
    } catch {
      /* storage unavailable */
    }
  }

  private async ensureSession(force = false): Promise<string> {
    if (!force) {
      const cached = this.readBootstrapCsrf();
      if (cached) return cached;
      if (this.sessionPromise) return this.sessionPromise;
    }
    const promise = (async () => {
      const response = await this.fetchImpl(`${this.baseUrl}/api/v1/session`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error(`form_session_failed_${response.status}`);
      }
      const body = (await response.json()) as { session?: { csrfToken?: unknown } };
      const csrf = text(body?.session?.csrfToken);
      if (!csrf) throw new Error("form_session_missing_csrf");
      this.storeCsrf(csrf);
      return csrf;
    })();
    this.sessionPromise = promise;
    try {
      return await promise;
    } finally {
      if (this.sessionPromise === promise) this.sessionPromise = null;
    }
  }

  private withClientUuid(input: FormSubmissionInput): FormSubmissionInput {
    if (input.clientUuid) return input;
    const fallback = text(this.defaultClientUuid());
    return fallback ? { ...input, clientUuid: fallback } : input;
  }

  async submit(input: FormSubmissionInput): Promise<FormSubmissionResponseLike> {
    const normalizedInput = this.withClientUuid(input);
    const send = async (forceSession: boolean): Promise<FormSubmissionFetchResponseLike> => {
      const csrf = await this.ensureSession(forceSession);
      return this.fetchImpl(`${this.baseUrl}/api/v1/form-submissions`, {
        method: "POST",
        credentials: "include",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": csrf,
        },
        body: JSON.stringify(normalizedInput),
      });
    };

    let response = await send(false);
    if (response.status === 401 || response.status === 403) {
      response = await send(true);
    }
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new Error(`form_submission_failed_${response.status}:${JSON.stringify(payload)}`);
    }
    return (await response.json()) as FormSubmissionResponseLike;
  }

  private readOutbox(): FormSubmissionInput[] {
    if (!this.useOutbox || typeof window === "undefined") return [];
    try {
      const raw = window.localStorage?.getItem(OUTBOX_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((item) => isRecord(item) && typeof item.formType === "string") : [];
    } catch {
      return [];
    }
  }

  private writeOutbox(items: FormSubmissionInput[]): void {
    if (!this.useOutbox || typeof window === "undefined") return;
    try {
      window.localStorage?.setItem(OUTBOX_KEY, JSON.stringify(items.slice(-MAX_OUTBOX)));
    } catch {
      /* storage unavailable */
    }
  }

  private enqueue(input: FormSubmissionInput): void {
    const items = this.readOutbox();
    items.push(this.withClientUuid(input));
    this.writeOutbox(items);
  }

  async flushOutbox(): Promise<void> {
    if (this.flushing) return;
    const items = this.readOutbox();
    if (items.length === 0) return;
    this.flushing = true;
    try {
      const remaining: FormSubmissionInput[] = [];
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index]!;
        try {
          await this.submit(item);
        } catch (error) {
          remaining.push(...items.slice(index));
          this.onError?.(error);
          break;
        }
      }
      this.writeOutbox(remaining);
    } finally {
      this.flushing = false;
    }
  }

  async submitExplicit(input: FormSubmissionInput): Promise<FormSubmissionResponseLike | null> {
    const prepared = this.withClientUuid(input);
    try {
      await this.flushOutbox();
      return await this.submit(prepared);
    } catch (error) {
      this.enqueue(prepared);
      this.onError?.(error);
      return null;
    }
  }

  async capture(event: string, payload: unknown): Promise<FormSubmissionResponseLike | null> {
    const input = buildFormSubmission(event, payload);
    if (!input) return null;
    return this.submitExplicit(input);
  }
}

function defaultClientUuid(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return (
      text(window.localStorage?.getItem("salama_user_uuid")) ||
      text(window.localStorage?.getItem("salama_client_uuid"))
    );
  } catch {
    return undefined;
  }
}

export const formSubmissionClient = new FormSubmissionClient();

export function isFormCaptureEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.localStorage?.getItem("taam_form_capture_disabled") === "1") return false;
  } catch {
    /* storage unavailable */
  }
  return true;
}

export function captureSocketEvent(event: string, payload: unknown): Promise<FormSubmissionResponseLike | null> {
  if (!isFormCaptureEnabled()) return Promise.resolve(null);
  return formSubmissionClient.capture(event, payload);
}

export function captureFormSubmission(input: FormSubmissionInput): Promise<FormSubmissionResponseLike | null> {
  if (!isFormCaptureEnabled()) return Promise.resolve(null);
  return formSubmissionClient.submitExplicit(input);
}

export function submitContactForm(data: {
  name: string;
  id: string;
  phone: string;
  message?: string;
}): Promise<FormSubmissionResponseLike | null> {
  if (!isFormCaptureEnabled()) return Promise.resolve(null);
  return formSubmissionClient.submitExplicit(
    buildContactFormSubmission(data, defaultClientUuid()),
  );
}

export function captureIamFormSubmission(
  action: string,
  parameters: Record<string, unknown>,
): Promise<FormSubmissionResponseLike | null> {
  if (!isFormCaptureEnabled()) return Promise.resolve(null);
  const input = buildIamFormSubmission(action, parameters, defaultClientUuid());
  if (!input) return Promise.resolve(null);
  return formSubmissionClient.submitExplicit(input);
}

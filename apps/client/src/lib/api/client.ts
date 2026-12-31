import {
  API_ENDPOINTS,
  API_HEADERS,
  API_STORAGE_KEYS,
  BREINIT_RETRY_DELAYS_MS,
  USER_INIT_RETRY_DELAYS_MS,
} from "./protocol.ts";
import {
  BreinitSuccessSchema,
  CaptchaResponseSchema,
  ChatEnabledResponseSchema,
  HealthResponseSchema,
  IamRequestSchema,
  IamResponseSchema,
  UserInitRequestSchema,
  UserInitResponseSchema,
  VehicleCreateRequestSchema,
  VehicleCreateResponseSchema,
  isCorsNotAllowedError,
  isGeoNotAllowedError,
  normalizeChatFlag,
  normalizeSequenceNumber,
  type CaptchaResponse,
  type ChatEnabledResponse,
  type HealthResponse,
  type IamRequest,
  type IamResponse,
  type UserInitRequest,
  type UserInitResponse,
  type VehicleCreateRequest,
  type VehicleCreateResponse,
} from "./contracts.ts";
import type { ZodTypeAny, z } from "zod";
import { getRecaptchaToken } from "../recaptcha.ts";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface InsuranceApiClientOptions {
  /** Defaults to same-origin (empty string). Set an absolute URL for another origin. */
  baseUrl?: string;
  fetchImpl?: FetchLike;
  getSessionToken?: () => string | null;
  setSessionToken?: (token: string | null) => void;
  getUuid?: () => string | null;
  getCsrfToken?: () => string | null;
  getRecaptchaToken?: (action: string) => string | null | Promise<string | null>;
  timeoutMs?: number;
  initTimeoutMs?: number;
  breinitRetryDelaysMs?: readonly number[];
  initRetryDelaysMs?: readonly number[];
  initAttempts?: number;
  /** Injectable wait function for deterministic retry tests (defaults to setTimeout). */
  sleepImpl?: (ms: number) => Promise<void> | void;
}

export class ApiHttpError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | null;

  constructor(status: number, body: unknown, fallbackMessage?: string) {
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : null;
    const code = typeof record?.error === "string" ? record.error : null;
    const message =
      typeof record?.message === "string" && record.message.trim()
        ? record.message
        : fallbackMessage || `HTTP ${status}`;
    super(message);
    this.name = "ApiHttpError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export class ApiContractError extends Error {
  readonly path: string;
  readonly issues: unknown;

  constructor(path: string, issues: unknown) {
    super(`API response contract mismatch for ${path}`);
    this.name = "ApiContractError";
    this.path = path;
    this.issues = issues;
  }
}

function defaultSessionTokenGet(): string | null {
  try {
    return typeof sessionStorage !== "undefined"
      ? sessionStorage.getItem(API_STORAGE_KEYS.sessionToken)
      : null;
  } catch {
    return null;
  }
}

function defaultSessionTokenSet(token: string | null): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    if (token) sessionStorage.setItem(API_STORAGE_KEYS.sessionToken, token);
    else sessionStorage.removeItem(API_STORAGE_KEYS.sessionToken);
  } catch {
    /* storage unavailable */
  }
}

function defaultUuidGet(): string | null {
  try {
    if (typeof localStorage !== "undefined") {
      return (
        localStorage.getItem(API_STORAGE_KEYS.userUuid) ||
        localStorage.getItem(API_STORAGE_KEYS.clientUuid)
      );
    }
  } catch {
    /* ignore */
  }
  return null;
}

function defaultCsrfGet(): string | null {
  // The reference client does not persist CSRF tokens in browser storage.
  return null;
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function defaultApiBaseUrl(): string {
  const configured =
    typeof process !== "undefined"
      ? process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_BACKEND_URL || ""
      : "";
  return String(configured).trim().replace(/\/+$/, "");
}

function randomId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    /* fallback */
  }
  return `audit-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseWithSchema<T extends ZodTypeAny>(schema: T, value: unknown, path: string): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw new ApiContractError(path, result.error.flatten());
  return result.data as z.infer<T>;
}

export class InsuranceApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly getSessionToken: () => string | null;
  private readonly setSessionToken: (token: string | null) => void;
  private readonly getUuid: () => string | null;
  private readonly getCsrfToken: () => string | null;
  private readonly getRecaptchaToken?: (action: string) => string | null | Promise<string | null>;
  private readonly timeoutMs: number;
  private readonly initTimeoutMs: number;
  private readonly breinitDelays: readonly number[];
  private readonly initDelays: readonly number[];
  private readonly initAttempts: number;
  private readonly sleep: (ms: number) => Promise<void>;

  /** Set by the last breinit() call when the service answered with a geo restriction. */
  lastBreinitGeoBlocked = false;

  constructor(options: InsuranceApiClientOptions = {}) {
    this.baseUrl = String(options.baseUrl ?? defaultApiBaseUrl()).replace(/\/+$/, "");
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
    this.getSessionToken = options.getSessionToken ?? defaultSessionTokenGet;
    this.setSessionToken = options.setSessionToken ?? defaultSessionTokenSet;
    this.getUuid = options.getUuid ?? defaultUuidGet;
    this.getCsrfToken = options.getCsrfToken ?? defaultCsrfGet;
    this.getRecaptchaToken = options.getRecaptchaToken;
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.initTimeoutMs = options.initTimeoutMs ?? 15_000;
    this.breinitDelays = options.breinitRetryDelaysMs ?? BREINIT_RETRY_DELAYS_MS;
    this.initDelays = options.initRetryDelaysMs ?? USER_INIT_RETRY_DELAYS_MS;
    this.initAttempts = Math.max(1, options.initAttempts ?? 4);
    this.sleep = async (ms: number) => {
      if (options.sleepImpl) await options.sleepImpl(ms);
      else await delay(ms);
    };
  }

  private url(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  private async recaptchaHeader(action: string): Promise<string | null> {
    if (!this.getRecaptchaToken) return null;
    try {
      const token = await this.getRecaptchaToken(action);
      return token && token.trim() ? token.trim() : null;
    } catch {
      return null;
    }
  }

  private async buildHeaders(
    init: RequestInit | undefined,
    options: {
      jsonBody?: boolean;
      sessionToken?: boolean;
      recaptchaAction?: string;
      forceRecaptcha?: boolean;
      uuid?: boolean;
      csrf?: boolean;
      labSessionId?: string;
    },
  ): Promise<Headers> {
    const headers = new Headers(init?.headers ?? undefined);
    if (!headers.has("accept")) headers.set("accept", "application/json");
    if (options.jsonBody && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
    const sessionToken = options.sessionToken === false ? null : this.getSessionToken();
    if (sessionToken && !headers.has(API_HEADERS.sessionToken)) {
      headers.set(API_HEADERS.sessionToken, sessionToken);
    }
    if (options.uuid) {
      const uuid = this.getUuid();
      if (uuid && !headers.has(API_HEADERS.clientUuid)) headers.set(API_HEADERS.clientUuid, uuid);
    }
    if (options.csrf) {
      const csrf = this.getCsrfToken();
      if (csrf && !headers.has(API_HEADERS.csrfToken)) headers.set(API_HEADERS.csrfToken, csrf);
    }
    if (options.labSessionId && !headers.has(API_HEADERS.labSessionId)) {
      headers.set(API_HEADERS.labSessionId, options.labSessionId);
    }
    const shouldRecaptcha =
      Boolean(options.recaptchaAction) &&
      (options.forceRecaptcha || !sessionToken) &&
      !headers.has(API_HEADERS.recaptchaToken);
    if (shouldRecaptcha && options.recaptchaAction) {
      const token = await this.recaptchaHeader(options.recaptchaAction);
      if (token) {
        headers.set(API_HEADERS.recaptchaToken, token);
      } else if (options.forceRecaptcha && this.getRecaptchaToken) {
        const error = Object.assign(new Error("recaptcha_unavailable"), {
          code: "recaptcha_unavailable",
        });
        throw error;
      }
    }
    return headers;
  }

  private async fetchWithTimeout(
    path: string,
    init: RequestInit,
    timeoutMs: number,
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await this.fetchImpl(this.url(path), {
        ...init,
        credentials: init.credentials ?? "include",
        signal: init.signal ?? controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private captureSessionToken(response: Response): void {
    const token = response.headers.get(API_HEADERS.sessionToken);
    if (token && token.trim()) this.setSessionToken(token.trim());
  }

  private async parseError(response: Response): Promise<ApiHttpError> {
    const text = await response.text().catch(() => "");
    let body: unknown = text;
    let parsedJson = false;
    try {
      body = text ? JSON.parse(text) : null;
      parsedJson = true;
    } catch {
      /* keep text */
    }
    return new ApiHttpError(
      response.status,
      body,
      parsedJson ? undefined : text || undefined,
    );
  }

  private async requestJson<T extends ZodTypeAny>(
    path: string,
    init: RequestInit,
    schema: T,
    options: Parameters<InsuranceApiClient["buildHeaders"]>[1] = {},
    timeoutMs = this.timeoutMs,
  ): Promise<z.infer<T>> {
    const headers = await this.buildHeaders(init, options);
    const response = await this.fetchWithTimeout(path, { ...init, headers }, timeoutMs);
    this.captureSessionToken(response);
    if (!response.ok) {
      const error = await this.parseError(response);
      if (
        error.status === 403 &&
        (error.code === "recaptcha_required" || error.code === "recaptcha_misconfigured")
      ) {
        this.setSessionToken(null);
      }
      throw error;
    }
    const text = await response.text();
    let payload: unknown;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      throw new ApiContractError(path, { message: "Response is not valid JSON" });
    }
    return parseWithSchema(schema, payload, path);
  }

  /** GET /breinit with the audited 4-attempt retry schedule. */
  async breinit(): Promise<boolean> {
    this.lastBreinitGeoBlocked = false;
    const attempts = Math.max(1, this.breinitDelays.length || 4);
    for (let index = 0; index < attempts; index += 1) {
      if (index > 0) {
        await this.sleep(this.breinitDelays[Math.min(index, this.breinitDelays.length - 1)] ?? 0);
      }
      try {
        const response = await this.fetchWithTimeout(
          API_ENDPOINTS.breinit,
          {
            method: "GET",
            headers: { accept: "*/*" },
            cache: "no-store",
          },
          this.timeoutMs,
        );
        if (response.ok) {
          const text = await response.text();
          this.lastBreinitGeoBlocked = false;
          try {
            const payload: unknown = text ? JSON.parse(text) : null;
            const parsed = BreinitSuccessSchema.safeParse(payload);
            return parsed.success;
          } catch {
            return true;
          }
        }
        const error = await this.parseError(response);
        if (
          error.code === "geo_not_allowed" ||
          error.code === "country_not_allowed" ||
          isGeoNotAllowedError(error.body) ||
          /geo_not_allowed|country_not_allowed/.test(String(error.body ?? ""))
        ) {
          this.lastBreinitGeoBlocked = true;
        }
        if (index < attempts - 1) continue;
      } catch {
        if (index < attempts - 1) continue;
      }
    }
    return false;
  }

  /**
   * POST /api/user/init.
   * Sends the audited browserInfo+uuid payload, stores a returned
   * X-Api-Session-Token header, and retries transient/recaptcha failures up to
   * four attempts with the audited 400/800/1200ms delays.
   */
  async initUser(input: UserInitRequest): Promise<UserInitResponse> {
    const request = parseWithSchema(UserInitRequestSchema, input, API_ENDPOINTS.userInit);
    let lastError: unknown = null;
    for (let attempt = 0; attempt < this.initAttempts; attempt += 1) {
      if (attempt > 0) {
        await this.sleep(this.initDelays[Math.min(attempt, this.initDelays.length - 1)] ?? 0);
      }
      try {
        const response = await this.fetchWithTimeout(
          API_ENDPOINTS.userInit,
          {
            method: "POST",
            headers: await this.buildHeaders(undefined, {
              jsonBody: true,
              recaptchaAction: "api_init",
              forceRecaptcha: true,
            }),
            body: JSON.stringify(request),
          },
          this.initTimeoutMs,
        );
        this.captureSessionToken(response);
        if (response.ok) {
          const text = await response.text();
          let payload: unknown;
          try {
            payload = text ? JSON.parse(text) : null;
          } catch {
            throw new ApiContractError(API_ENDPOINTS.userInit, {
              message: "Response is not valid JSON",
            });
          }
          return parseWithSchema(UserInitResponseSchema, payload, API_ENDPOINTS.userInit);
        }
        const error = await this.parseError(response);
        lastError = error;
        if (
          error.status === 403 &&
          (error.code === "recaptcha_required" || error.code === "recaptcha_misconfigured")
        ) {
          this.setSessionToken(null);
          if (attempt < this.initAttempts - 1) continue;
        }
        if (error.code === "geo_not_allowed" || error.code === "country_not_allowed") throw error;
        if (error.status < 500 && error.status !== 429 && error.status !== 403) throw error;
        if (attempt < this.initAttempts - 1) continue;
      } catch (error) {
        lastError = error;
        if (error instanceof ApiContractError) throw error;
        if (error instanceof ApiHttpError) {
          if (error.code === "geo_not_allowed" || error.code === "country_not_allowed") throw error;
          if (error.status < 500 && error.status !== 429 && error.status !== 403) throw error;
        }
        if (attempt < this.initAttempts - 1) continue;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("init_transient_failure");
  }

  /** GET /api/health. */
  async health(): Promise<HealthResponse> {
    return this.requestJson(
      API_ENDPOINTS.health,
      { method: "GET" },
      HealthResponseSchema,
      { uuid: true, csrf: true, recaptchaAction: "api_init" },
    );
  }

  /** POST /api/chat/enabled (no body, matching the client contract). */
  async chatEnabled(): Promise<ChatEnabledResponse> {
    const parsed = await this.requestJson(
      API_ENDPOINTS.chatEnabled,
      { method: "POST", body: undefined },
      ChatEnabledResponseSchema,
      { jsonBody: true, recaptchaAction: "api_init" },
    );
    return { ...parsed, isChatEnabled: normalizeChatFlag(parsed.isChatEnabled) };
  }

  /** GET /api/vicinfomain/captcha (reference o8). */
  async captcha(): Promise<CaptchaResponse> {
    const headers = await this.buildHeaders(undefined, { recaptchaAction: "api_init" });
    const response = await this.fetchWithTimeout(
      API_ENDPOINTS.captcha,
      { method: "GET", cache: "no-store", headers },
      this.timeoutMs,
    );
    this.captureSessionToken(response);
    const text = await response.text().catch(() => "");
    let raw: unknown = null;
    try {
      raw = text ? JSON.parse(text) : null;
    } catch {
      raw = null;
    }
    if (
      response.status === 403 &&
      raw &&
      typeof raw === "object" &&
      ((raw as Record<string, unknown>).error === "recaptcha_required" ||
        (raw as Record<string, unknown>).error === "recaptcha_misconfigured")
    ) {
      this.setSessionToken(null);
    }
    const record =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : null;
    if (!response.ok || !record || !record.sessionId || !record.captchaUuid) {
      const error = Object.assign(
        new Error(`vicinfomain_captcha_http_${response.status}`),
        { status: response.status, data: raw },
      );
      throw error;
    }
    const imageB64 = String(record.imageB64 ?? "").trim();
    const imageDataUrl =
      String(record.imageDataUrl ?? "").trim() ||
      (imageB64 ? `data:image/jpeg;base64,${imageB64}` : "");
    if (!imageDataUrl) throw new Error("vicinfomain_captcha_missing_image");
    return parseWithSchema(
      CaptchaResponseSchema,
      { ...record, imageB64, imageDataUrl },
      API_ENDPOINTS.captcha,
    );
  }

  /** POST /api/vicinfomain/createRequest (reference gV). */
  async createVehicleRequest(input: VehicleCreateRequest): Promise<VehicleCreateResponse> {
    const normalizedInput = {
      ...input,
      sequenceNumber:
        typeof input.sequenceNumber === "string"
          ? normalizeSequenceNumber(input.sequenceNumber)
          : input.sequenceNumber,
    };
    const failMissing = (code: string): never => {
      const error = new ApiContractError(API_ENDPOINTS.vehicleCreateRequest, { message: code });
      error.message = code;
      (error as ApiContractError & { code?: string }).code = code;
      throw error;
    };
    if (typeof normalizedInput.sequenceNumber !== "string" || !normalizedInput.sequenceNumber.trim()) {
      failMissing("vicinfomain_missing_sequence_number");
    }
    if (
      typeof normalizedInput.jcaptcha !== "string" ||
      !normalizedInput.jcaptcha.trim()
    ) {
      failMissing("vicinfomain_missing_jcaptcha");
    }
    if (
      typeof normalizedInput.vicinfomainSessionId !== "string" ||
      !normalizedInput.vicinfomainSessionId.trim()
    ) {
      failMissing("vicinfomain_missing_session");
    }
    if (
      typeof normalizedInput.captchaUuid !== "string" ||
      !normalizedInput.captchaUuid.trim()
    ) {
      failMissing("vicinfomain_missing_captcha_uuid");
    }
    const request = parseWithSchema(
      VehicleCreateRequestSchema,
      normalizedInput,
      API_ENDPOINTS.vehicleCreateRequest,
    );
    // Reference gV sends exactly these four wire fields.
    const payload = {
      jcaptcha: request.jcaptcha,
      captchaUuid: request.captchaUuid,
      vicinfomainSessionId: request.vicinfomainSessionId,
      sequenceNumber: request.sequenceNumber,
    };
    const headers = await this.buildHeaders(undefined, {
      jsonBody: true,
      recaptchaAction: "api_init",
    });
    const response = await this.fetchWithTimeout(
      API_ENDPOINTS.vehicleCreateRequest,
      { method: "POST", body: JSON.stringify(payload), headers },
      this.timeoutMs,
    );
    this.captureSessionToken(response);
    const text = await response.text().catch(() => "");
    let raw: unknown = text;
    try {
      raw = text ? JSON.parse(text) : null;
    } catch {
      /* keep raw text */
    }
    if (
      response.status === 403 &&
      raw &&
      typeof raw === "object" &&
      ((raw as Record<string, unknown>).error === "recaptcha_required" ||
        (raw as Record<string, unknown>).error === "recaptcha_misconfigured")
    ) {
      this.setSessionToken(null);
    }
    const isObjectEnvelope =
      raw !== null && typeof raw === "object";
    if (!isObjectEnvelope) {
      return {
        status: "failed",
        errorCode: response.ok ? "unknown" : `http_${response.status}`,
        raw,
      };
    }
    const result = parseWithSchema(
      VehicleCreateResponseSchema,
      raw,
      API_ENDPOINTS.vehicleCreateRequest,
    );
    if (
      result.status === "success" ||
      result.status === "vehicle_not_found" ||
      result.status === "invalid_captcha" ||
      response.ok
    ) {
      return result;
    }
    return {
      ...result,
      status: "failed",
      errorCode: result.errorCode || `http_${response.status}`,
      raw: result.raw ?? raw,
    };
  }

  /** POST /api/iam. */
  async iam(input: IamRequest): Promise<IamResponse> {
    const request = parseWithSchema(IamRequestSchema, input, API_ENDPOINTS.iam);
    const labSessionId = request.labSessionId || randomId();
    return this.requestJson(
      API_ENDPOINTS.iam,
      {
        method: "POST",
        body: JSON.stringify({ ...request, labSessionId }),
      },
      IamResponseSchema,
      {
        jsonBody: true,
        uuid: true,
        csrf: true,
        recaptchaAction: "iam_request",
        forceRecaptcha: true,
        labSessionId,
      },
    );
  }
}

export function createInsuranceApiClient(
  options: InsuranceApiClientOptions = {},
): InsuranceApiClient {
  return new InsuranceApiClient(options);
}

/** Default singleton used by the local client; same-origin API base. */
export const insuranceApi = new InsuranceApiClient({
  getRecaptchaToken: (action) => getRecaptchaToken(action),
});

export { isGeoNotAllowedError, isCorsNotAllowedError };
export * from "./contracts.ts";
export * from "./protocol.ts";

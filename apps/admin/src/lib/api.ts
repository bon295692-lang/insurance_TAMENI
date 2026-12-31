import { isLoginPath } from "./authRoute";
import { readAdminToken } from "./adminStorage";

// Same-origin by default so production builds never depend on a developer host.
export const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ApiFetchOptions = RequestInit & {
  csrfToken?: string;
  /** Avoid triggering the global "session expired" flow (used by /me and login). */
  suppressAuthEvent?: boolean;
  timeoutMs?: number;
};

type ErrorEnvelope = {
  error?: { message?: string; code?: string } | string;
  message?: string;
  code?: string;
};

function readError(data: unknown, status: number): { message: string; code?: string } {
  const envelope = (data ?? null) as ErrorEnvelope | null;
  const nested = envelope && typeof envelope.error === "object" ? envelope.error : null;
  const message =
    nested?.message ||
    (typeof envelope?.error === "string" ? envelope.error : undefined) ||
    envelope?.message ||
    (status === 401
      ? "انتهت جلسة المشرف. يرجى تسجيل الدخول مرة أخرى."
      : status === 403
        ? "لا تملك صلاحية تنفيذ هذا الإجراء"
        : "تعذر تنفيذ الطلب");
  const code = nested?.code || envelope?.code;
  return { message, code };
}

function notify(name: string, detail?: unknown): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

async function requestApi<T>(url: string, options: ApiFetchOptions = {}): Promise<T> {
  const { csrfToken, headers, suppressAuthEvent, timeoutMs = 20_000, signal, ...rest } = options;
  const nextHeaders = new Headers(headers);
  if (rest.body && !(rest.body instanceof FormData) && !nextHeaders.has("content-type")) {
    nextHeaders.set("content-type", "application/json");
  }
  if (!nextHeaders.has("accept")) nextHeaders.set("accept", "application/json");
  const adminToken = readAdminToken();
  if (adminToken && !nextHeaders.has("authorization")) {
    nextHeaders.set("authorization", `Bearer ${adminToken}`);
  }
  if (csrfToken) nextHeaders.set("x-csrf-token", csrfToken);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const abort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", abort, { once: true });
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      credentials: "include",
      headers: nextHeaders,
      signal: controller.signal
    });
  } catch (error) {
    const aborted = error instanceof DOMException && error.name === "AbortError";
    throw new ApiError(
      aborted ? "انتهت مهلة الطلب. يرجى المحاولة مرة أخرى." : "تعذر الاتصال بالخادم. تحقق من الاتصال وحاول مرة أخرى.",
      aborted ? 408 : 0,
      aborted ? "REQUEST_TIMEOUT" : "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }

  const raw = await response.text().catch(() => "");
  let data: unknown = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const { message, code } = readError(data, response.status);
    const onLoginPage = typeof window !== "undefined" && isLoginPath(window.location.pathname);
    // A 401 on /login is a normal logged-out state (or a failed login attempt),
    // not a session-expiry event. Do not trigger a global redirect/expiry loop.
    if (response.status === 401 && !suppressAuthEvent && !onLoginPage) notify("admin:unauthorized");
    if (response.status === 403 && code === "ADMIN_CSRF_INVALID" && !suppressAuthEvent) {
      notify("admin:csrf-invalid");
    }
    throw new ApiError(message, response.status, code);
  }
  return data as T;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  return requestApi<T>(`${API_URL}/api/v1${path}`, options);
}

export async function apiFetchReference<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  return requestApi<T>(`${API_URL}/api/admin${path}`, options);
}

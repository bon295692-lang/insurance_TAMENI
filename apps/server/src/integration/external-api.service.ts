import { Injectable } from "@nestjs/common";
import { env } from "../config/env";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type UpstreamResult = {
  ok: boolean;
  status: number;
  contentType?: string;
  data?: unknown;
  cloudflareBlocked?: boolean;
  upstream: string;
  error?: string;
  message?: string;
};

export function upstreamBaseUrl(): string {
  return String(env.NXMO_API_URL ?? "").trim().replace(/\/+$/, "");
}

export function upstreamHeaders(options: {
  baseUrl: string;
  apiKey?: string;
  keyHeader?: string;
  authScheme?: string;
  userAgent?: string;
  referer?: string;
  origin?: string;
  extra?: Record<string, string>;
}): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json, text/plain, */*",
    "User-Agent":
      options.userAgent ||
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Referer: options.referer || "https://bondata.cc/",
    Origin: options.origin || "https://bondata.cc"
  };
  const apiKey = options.apiKey?.trim();
  if (apiKey) {
    const headerName = (options.keyHeader || "Authorization").trim();
    const scheme = options.authScheme?.trim();
    headers[headerName] = scheme ? `${scheme} ${apiKey}` : apiKey;
  }
  for (const [key, value] of Object.entries(options.extra ?? {})) {
    if (!value) continue;
    const lower = key.toLowerCase();
    if (lower === "host" || lower === "content-length") continue;
    headers[key] = value;
  }
  return headers;
}

export function normalizeUpstreamPath(path: string): string {
  const value = String(path ?? "").trim();
  if (!value) throw new Error("VALIDATION:path is required");
  if (value.includes("://") || value.includes("\\")) {
    throw new Error("VALIDATION:path must be relative to the configured API");
  }
  const normalized = value.startsWith("/") ? value : `/${value}`;
  if (normalized.startsWith("//")) {
    throw new Error("VALIDATION:path must not be a protocol-relative URL");
  }
  return normalized;
}

@Injectable()
export class ExternalApiService {
  isConfigured(): boolean {
    return Boolean(upstreamBaseUrl());
  }

  private resolveUrl(path: string): string {
    const base = upstreamBaseUrl();
    if (!base) throw new Error("CONFIGURATION:NXMO_API_URL is not configured");
    return `${base}${normalizeUpstreamPath(path)}`;
  }

  private async execute(path: string, method: HttpMethod, payload?: unknown, extra?: Record<string, string>): Promise<UpstreamResult> {
    const base = upstreamBaseUrl();
    if (!base) {
      return {
        ok: false,
        status: 503,
        error: "integration_not_configured",
        message: "NXMO_API_URL is not configured",
        upstream: ""
      };
    }
    let url: string;
    try {
      url = this.resolveUrl(path);
    } catch (error) {
      return {
        ok: false,
        status: 400,
        error: "invalid_upstream_request",
        message: error instanceof Error ? error.message.replace(/^VALIDATION:/, "") : "Invalid upstream request",
        upstream: base
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.NXMO_API_TIMEOUT_MS);
    const headers = upstreamHeaders({
      baseUrl: base,
      apiKey: env.NXMO_API_KEY,
      keyHeader: env.NXMO_API_KEY_HEADER,
      authScheme: env.NXMO_API_AUTH_SCHEME,
      userAgent: env.NXMO_API_USER_AGENT,
      referer: env.NXMO_API_REFERER,
      origin: env.NXMO_API_ORIGIN,
      extra: extra
    });
    const init: RequestInit = { method, headers, signal: controller.signal };
    if (payload !== undefined && payload !== null) {
      headers["Content-Type"] = extra?.["Content-Type"] ?? extra?.["content-type"] ?? "application/json";
      init.body = typeof payload === "string" ? payload : JSON.stringify(payload);
    }

    try {
      const response = await fetch(url, init);
      const contentType = response.headers.get("content-type") ?? "";
      const cfRay = response.headers.get("cf-ray");
      const cloudflareBlocked = response.status === 403 && Boolean(cfRay);
      const raw = await response.text();
      let data: unknown = raw;
      if (contentType.includes("application/json")) {
        try {
          data = JSON.parse(raw);
        } catch {
          data = raw;
        }
      } else {
        data = raw.length > 4000 ? `${raw.slice(0, 4000)}…` : raw;
      }
      return {
        ok: response.ok,
        status: response.status,
        contentType,
        data,
        cloudflareBlocked,
        upstream: `${base}${normalizeUpstreamPath(path).split("?")[0]}`
      };
    } catch (error) {
      const aborted = error instanceof Error && error.name === "AbortError";
      return {
        ok: false,
        status: aborted ? 504 : 502,
        error: aborted ? "upstream_timeout" : "upstream_unreachable",
        message: aborted ? "Upstream API timed out" : "Upstream API request failed",
        upstream: base
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async get(path: string, extraHeaders?: Record<string, string>): Promise<UpstreamResult> {
    return this.execute(path, "GET", undefined, extraHeaders);
  }

  async request(input: {
    path: string;
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  }): Promise<UpstreamResult> {
    const method = String(input.method ?? "GET").toUpperCase() as HttpMethod;
    if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      return {
        ok: false,
        status: 400,
        error: "invalid_upstream_request",
        message: "Unsupported upstream method",
        upstream: upstreamBaseUrl()
      };
    }
    const allowedHeaders: Record<string, string> = {};
    for (const [key, value] of Object.entries(input.headers ?? {})) {
      if (typeof value !== "string") continue;
      const lower = key.toLowerCase();
      if (!["content-type", "accept", "accept-language", "x-request-id"].includes(lower)) continue;
      allowedHeaders[key] = value;
    }
    return this.execute(input.path, method, input.body, allowedHeaders);
  }
}

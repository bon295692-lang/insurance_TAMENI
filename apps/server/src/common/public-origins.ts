import { env } from "../config/env";
import type { HeaderBag } from "./visitor-profile";

function headerFirst(headers: HeaderBag, name: string): string {
  const raw = headers[name] ?? headers[name.toLowerCase()];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === "string" ? value.trim() : "";
}

function normalizeOrigin(value: string): string | null {
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function configuredOrigins(): string[] {
  const values: string[] = [
    env.CLIENT_URL,
    env.ADMIN_URL,
    env.APP_URL ?? "",
    "https://bondata.cc",
    "https://insurance-tameni-client.tegaraowner.workers.dev",
    "https://insurance-tameni-admin.tegaraowner.workers.dev",
    "https://bonsar.cc",
    "https://www.bonsar.cc"
  ];
  for (const part of String(env.ALLOWED_ORIGINS ?? "").split(",")) {
    values.push(part);
  }
  const origins = values
    .map(normalizeOrigin)
    .filter((value): value is string => Boolean(value));
  return Array.from(new Set(origins));
}

export function rootCookieDomain(): string | undefined {
  const raw = String(env.COOKIE_DOMAIN ?? "").trim().replace(/^\.+/, "").toLowerCase();
  if (!raw || !/^[a-z0-9.-]+$/.test(raw)) return undefined;
  return raw;
}

function hostOnly(value: string): string {
  return value.trim().toLowerCase().replace(/:\d+$/, "");
}

/**
 * Session cookies are host-only when requests pass through a frontend Worker
 * proxy (identified by x-origin-forwarded-host), and become SameSite=None with
 * the configured root domain when the browser talks directly to COOKIE_DOMAIN.
 */
export function sessionCookiePolicy(headers: HeaderBag): {
  domain?: string;
  sameSite: "none" | "lax";
  secure: boolean;
} {
  const domain = rootCookieDomain();
  const proxiedHost =
    headerFirst(headers, "x-origin-forwarded-host") ||
    headerFirst(headers, "x-origin-host");
  const hosts = [headerFirst(headers, "x-forwarded-host"), headerFirst(headers, "host")]
    .map(hostOnly)
    .filter(Boolean);
  const directRoot = Boolean(
    domain &&
      !proxiedHost &&
      hosts.length > 0 &&
      hosts.every((host) => host === domain || host.endsWith(`.${domain}`))
  );
  if (directRoot && domain) {
    return { domain, sameSite: "none", secure: true };
  }
  return { sameSite: "lax", secure: env.NODE_ENV === "production" };
}

/**
 * HTTP geo-blocking is restricted to customer/visitor surfaces.
 *
 * Admin dashboard endpoints (`/api/admin/*` and the versioned NestJS alias
 * `/api/v1/admin/*`) must work from any country. Socket.IO handshakes are
 * also excluded from the HTTP hook because the Socket.IO middleware performs
 * its own visitor geo check while allowing authenticated admin sockets.
 */
const GEO_HEADER_NAMES = ["cf-ipcountry", "x-vercel-ip-country", "x-country-code", "x-geo-country"] as const;

export function geoCountryFromHeaders(headers: Record<string, unknown> | undefined | null): string | null {
  if (!headers) return null;
  for (const name of GEO_HEADER_NAMES) {
    const raw = headers[name];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (typeof value !== "string" || !value.trim()) continue;
    const normalized = value.trim().toUpperCase();
    if (/^[A-Z0-9]{2,3}$/.test(normalized)) return normalized;
  }
  return null;
}

export function isLoopbackAddress(address: string | undefined | null): boolean {
  const normalized = String(address ?? "").trim().toLowerCase();
  if (!normalized) return false;
  return (
    normalized === "::1" ||
    normalized.startsWith("127.") ||
    normalized.startsWith("::ffff:127.")
  );
}

/**
 * Resolve the visitor country without trusting a missing CDN header to mean
 * Saudi Arabia. Loopback requests (local health checks and tests) keep the
 * historical SA fallback; every other request without a geolocation header
 * resolves to null and must be rejected fail-closed by callers.
 */
export function resolveGeoCountry(
  headers: Record<string, unknown> | undefined | null,
  remoteAddress?: string | null
): string | null {
  const header = geoCountryFromHeaders(headers);
  if (header) return header;
  return isLoopbackAddress(remoteAddress) ? "SA" : null;
}

export function isAdminGeoExemptPath(pathname: string): boolean {
  const path = String(pathname || "").split("?")[0] || "";
  return (
    path === "/api/admin" ||
    path.startsWith("/api/admin/") ||
    path === "/api/v1/admin" ||
    path.startsWith("/api/v1/admin/")
  );
}

export function isSocketIoPath(pathname: string): boolean {
  const path = String(pathname || "").split("?")[0] || "";
  return path === "/socket.io" || path.startsWith("/socket.io/");
}

export function isVisitorGeoExemptPath(pathname: string): boolean {
  const path = String(pathname || "");
  return (
    isAdminGeoExemptPath(path) ||
    isSocketIoPath(path) ||
    path === "/api/v1/health" ||
    path === "/api/v1/public/settings"
  );
}

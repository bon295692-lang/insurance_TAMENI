/**
 * HTTP geo-blocking is restricted to customer/visitor surfaces.
 *
 * Admin dashboard endpoints (`/api/admin/*` and the versioned NestJS alias
 * `/api/v1/admin/*`) must work from any country. Socket.IO handshakes are
 * also excluded from the HTTP hook because the Socket.IO middleware performs
 * its own visitor geo check while allowing authenticated admin sockets.
 */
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
    path === "/api/v1/public/settings"
  );
}

/* Canonical API/Socket origin for the admin dashboard is https://bondata.cc.
 * Keep the admin bundle byte-compatible with the reference while routing its
 * /api/admin/* fetches through the same-origin admin Worker. The Worker proxies
 * to bondata.cc and forwards Set-Cookie/Cookie, so the HttpOnly SameSite=Strict
 * admin_session cookie becomes first-party and survives cross-site restrictions.
 */
(function () {
  if (typeof window === "undefined" || typeof window.fetch !== "function") return;
  var API_ORIGIN = "https://bondata.cc";
  var nativeFetch = window.fetch.bind(window);

  function sameOriginAdminUrl(input) {
    try {
      var raw =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input && typeof input.url === "string"
              ? input.url
              : "";
      if (!raw) return null;
      var resolved = new URL(raw, window.location.href);
      if (resolved.origin !== API_ORIGIN) return null;
      var pathname = resolved.pathname;
      var isAdminApi =
        pathname === "/api/admin" ||
        pathname.indexOf("/api/admin/") === 0 ||
        pathname === "/api/v1/admin" ||
        pathname.indexOf("/api/v1/admin/") === 0;
      return isAdminApi ? pathname + resolved.search + resolved.hash : null;
    } catch {
      return null;
    }
  }

  window.fetch = function (input, init) {
    var target = sameOriginAdminUrl(input);
    if (!target) return nativeFetch(input, init);
    var nextInit = init ? Object.assign({}, init) : {};
    if (nextInit.credentials === undefined) nextInit.credentials = "same-origin";
    if (typeof Request !== "undefined" && input instanceof Request) {
      try {
        return nativeFetch(new Request(target, input), nextInit);
      } catch {
        /* Fall through to the URL form when a Request cannot be reconstructed. */
      }
    }
    return nativeFetch(target, nextInit);
  };
})();

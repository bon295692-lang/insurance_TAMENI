/* Route the reference runtime's hard-coded API/Socket origin to this deployment. */
(function () {
  var apiOriginPattern = /^https?:\/\/nxmo-apidat\.cc(?::(?:80|443))?/i;
  var socketOriginPattern = /^wss?:\/\/nxmo-apidat\.cc(?::(?:80|443))?/i;
  var sameOrigin = window.location.origin;
  var socketOrigin =
    window.location.protocol === "https:" ? "wss://" + window.location.host : "ws://" + window.location.host;
  function rewrite(value) {
    var url = String(value);
    if (apiOriginPattern.test(url)) return sameOrigin + url.replace(apiOriginPattern, "");
    if (socketOriginPattern.test(url)) return socketOrigin + url.replace(socketOriginPattern, "");
    return url;
  }
  var nativeFetch = window.fetch;
  if (nativeFetch) {
    window.fetch = function (input, init) {
      if (typeof input === "string") input = rewrite(input);
      else if (input instanceof Request && rewrite(input.url) !== input.url) input = new Request(rewrite(input.url), input);
      return nativeFetch.call(this, input, init);
    };
  }
  var NativeXHR = window.XMLHttpRequest;
  if (NativeXHR && NativeXHR.prototype && NativeXHR.prototype.open) {
    var nativeOpen = NativeXHR.prototype.open;
    NativeXHR.prototype.open = function (method, url) {
      var args = Array.prototype.slice.call(arguments);
      args[1] = rewrite(url);
      return nativeOpen.apply(this, args);
    };
  }
  var NativeWebSocket = window.WebSocket;
  if (NativeWebSocket) {
    window.WebSocket = class extends NativeWebSocket {
      constructor(url, protocols) {
        if (protocols === undefined) super(rewrite(String(url)));
        else super(rewrite(String(url)), protocols);
      }
    };
  }
})();

import { describe, expect, it } from "vitest";
import {
  geoCountryFromHeaders,
  isAdminGeoExemptPath,
  isLoopbackAddress,
  isSocketIoPath,
  isVisitorGeoExemptPath,
  resolveGeoCountry
} from "../src/common/geo-policy";

describe("visitor geo policy", () => {
  it("exempts admin HTTP endpoints from country restrictions", () => {
    expect(isAdminGeoExemptPath("/api/admin/verify-session")).toBe(true);
    expect(isAdminGeoExemptPath("/api/admin/login")).toBe(true);
    expect(isAdminGeoExemptPath("/api/v1/admin/me")).toBe(true);
    expect(isAdminGeoExemptPath("/api/v1/admin/sessions")).toBe(true);
    expect(isAdminGeoExemptPath("/api/admin")).toBe(true);
    expect(isAdminGeoExemptPath("/api/v1/admin")).toBe(true);
    expect(isAdminGeoExemptPath("/api/administrator")).toBe(false);
  });

  it("exempts Socket.IO HTTP handshakes so admin sockets can be authenticated", () => {
    expect(isSocketIoPath("/socket.io")).toBe(true);
    expect(isSocketIoPath("/socket.io/")).toBe(true);
    expect(isSocketIoPath("/api/chat/enabled")).toBe(false);
    expect(isVisitorGeoExemptPath("/socket.io/?EIO=4&transport=polling")).toBe(true);
  });

  it("keeps visitor endpoints geo-restricted", () => {
    expect(isAdminGeoExemptPath("/breinit")).toBe(false);
    expect(isVisitorGeoExemptPath("/breinit")).toBe(false);
    expect(isVisitorGeoExemptPath("/api/user/init")).toBe(false);
    expect(isVisitorGeoExemptPath("/api/vicinfomain/createRequest")).toBe(false);
    expect(isVisitorGeoExemptPath("/api/health")).toBe(false);
    expect(isVisitorGeoExemptPath("/api/v1/health")).toBe(true);
    expect(isVisitorGeoExemptPath("/api/v1/public/settings")).toBe(true);
  });

  it("fails closed when a CDN country header is missing on non-loopback traffic", () => {
    expect(geoCountryFromHeaders({})).toBeNull();
    expect(geoCountryFromHeaders({ "cf-ipcountry": "us" })).toBe("US");
    expect(resolveGeoCountry({}, "172.18.0.5")).toBeNull();
    expect(resolveGeoCountry({}, "::ffff:192.0.2.10")).toBeNull();
    expect(resolveGeoCountry({}, "127.0.0.1")).toBe("SA");
    expect(resolveGeoCountry({}, "::ffff:127.0.0.1")).toBe("SA");
    expect(resolveGeoCountry({}, "::1")).toBe("SA");
    expect(resolveGeoCountry({ "x-geo-country": "jo" }, "172.18.0.5")).toBe("JO");
    expect(isLoopbackAddress("127.0.0.1")).toBe(true);
    expect(isLoopbackAddress("172.18.0.5")).toBe(false);
  });
});

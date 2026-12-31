import { describe, expect, it } from "vitest";
import {
  isAdminGeoExemptPath,
  isSocketIoPath,
  isVisitorGeoExemptPath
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
    expect(isVisitorGeoExemptPath("/api/v1/public/settings")).toBe(true);
  });
});

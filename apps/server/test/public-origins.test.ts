import { afterEach, describe, expect, it, vi } from "vitest";
import { configuredOrigins } from "../src/common/public-origins";

describe("public origin allowlist", () => {
  it("includes the bonsar.cc admin origins and the bondata.cc backend origin", () => {
    const origins = configuredOrigins();
    expect(origins).toContain("https://bonsar.cc");
    expect(origins).toContain("https://www.bonsar.cc");
    expect(origins).toContain("https://bondata.cc");
    expect(origins).toContain("https://insurance-tameni-admin.tegaraowner.workers.dev");
  });
});

describe("session cookie policy", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("keeps session cookies host-only when forwarded through gateway or admin Workers", async () => {
    vi.stubEnv("COOKIE_DOMAIN", "bondata.cc");
    vi.resetModules();
    const { sessionCookiePolicy } = await import("../src/common/public-origins");

    expect(
      sessionCookiePolicy({
        host: "bondata.cc",
        "x-forwarded-host": "bondata.cc",
        "x-origin-host": "bondata-gateway.tegaraowner.workers.dev"
      })
    ).toEqual({ sameSite: "lax", secure: false });

    expect(
      sessionCookiePolicy({
        host: "bondata.cc",
        "x-origin-forwarded-host": "bonsar.cc"
      })
    ).toEqual({ sameSite: "lax", secure: false });

    expect(sessionCookiePolicy({ host: "bondata.cc" })).toEqual({
      domain: "bondata.cc",
      sameSite: "none",
      secure: true
    });
  });
});

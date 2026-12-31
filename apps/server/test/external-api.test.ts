import { describe, expect, it } from "vitest";
import { normalizeUpstreamPath, upstreamHeaders } from "../src/integration/external-api.service";

describe("external API integration", () => {
  it("builds outbound requests with the expected referer, origin, user agent and API key", () => {
    const headers = upstreamHeaders({
      baseUrl: "https://nxmo-apidat.cc",
      apiKey: "secret-key",
      keyHeader: "Authorization",
      authScheme: "Bearer",
      userAgent: "TestAgent/1.0",
      referer: "https://bondata.cc/",
      origin: "https://bondata.cc"
    });
    expect(headers["User-Agent"]).toBe("TestAgent/1.0");
    expect(headers.Referer).toBe("https://bondata.cc/");
    expect(headers.Origin).toBe("https://bondata.cc");
    expect(headers.Authorization).toBe("Bearer secret-key");
  });

  it("omits the API key header when no key is configured", () => {
    const headers = upstreamHeaders({ baseUrl: "https://example.test" });
    expect(headers.Authorization).toBeUndefined();
    expect(headers.Referer).toBe("https://bondata.cc/");
  });

  it("only accepts relative upstream paths", () => {
    expect(normalizeUpstreamPath("api/health")).toBe("/api/health");
    expect(normalizeUpstreamPath("/api/health?x=1")).toBe("/api/health?x=1");
    expect(() => normalizeUpstreamPath("https://evil.example/")).toThrow();
    expect(() => normalizeUpstreamPath("//evil.example/")).toThrow();
    expect(() => normalizeUpstreamPath("")).toThrow();
  });
});

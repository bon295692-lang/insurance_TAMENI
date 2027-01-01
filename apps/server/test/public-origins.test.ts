import { describe, expect, it } from "vitest";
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

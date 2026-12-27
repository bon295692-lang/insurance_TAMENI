import { describe, expect, it } from "vitest";
import { encodeBase32, hotp, verifyTotp } from "../src/admin/totp";
import { hashPassword, verifyPassword } from "../src/admin/password";

const rfcSecret = encodeBase32(Buffer.from("12345678901234567890"));

describe("admin security primitives", () => {
  it("hashes and verifies admin passwords", async () => {
    const hash = await hashPassword("a-long-admin-password");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("a-long-admin-password", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("matches the RFC 6238 HOTP vector", () => {
    expect(hotp(rfcSecret, Math.floor(59 / 30), 8)).toBe("94287082");
  });

  it("verifies a current TOTP code", () => {
    const code = hotp(rfcSecret, Math.floor(59000 / 1000 / 30));
    expect(verifyTotp(rfcSecret, code, 59000)).toBe(true);
    expect(verifyTotp(rfcSecret, code, 59000 + 120_000)).toBe(false);
  });
});

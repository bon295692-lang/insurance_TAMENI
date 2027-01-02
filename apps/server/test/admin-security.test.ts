import { describe, expect, it, vi } from "vitest";
import { UnauthorizedException } from "@nestjs/common";
import { AdminAuthGuard, AdminCsrfGuard, csrfTokenForSession, sha256 } from "../src/admin/admin.auth.guard";
import { hasAdminPermission } from "../src/admin/admin.permissions";
import { AdminController } from "../src/admin/admin.controller";
import { encodeBase32, hotp, verifyTotp } from "../src/admin/totp";
import { hashPassword, verifyPassword } from "../src/admin/password";

const rfcSecret = encodeBase32(Buffer.from("12345678901234567890"));

function httpContext(request: Record<string, unknown>) {
  return {
    switchToHttp: () => ({
      getRequest: () => request
    })
  } as never;
}

describe("admin security primitives", () => {
  it("enforces the role permission matrix consistently", () => {
    expect(hasAdminPermission("SUPERADMIN", "settings:write")).toBe(true);
    expect(hasAdminPermission("OPS_MANAGER", "settings:write")).toBe(true);
    expect(hasAdminPermission("OPS_MANAGER", "admins:manage")).toBe(false);
    expect(hasAdminPermission("SUPPORT", "leads:write")).toBe(true);
    expect(hasAdminPermission("SUPPORT", "settings:write")).toBe(false);
    expect(hasAdminPermission("AUDITOR", "settings:read")).toBe(true);
    expect(hasAdminPermission("AUDITOR", "settings:write")).toBe(false);
    expect(hasAdminPermission("VIEWER", "leads:read")).toBe(true);
    expect(hasAdminPermission("VIEWER", "leads:write")).toBe(false);
    expect(hasAdminPermission("UNKNOWN_ROLE", "dashboard:read")).toBe(false);
  });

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

  it("returns 401 for /admin/me requests without an admin session cookie", async () => {
    const guard = new AdminAuthGuard({} as never, {} as never);
    let thrown: unknown;
    try {
      await guard.canActivate(httpContext({ cookies: {}, headers: {} }));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(UnauthorizedException);
    expect((thrown as UnauthorizedException).getResponse()).toMatchObject({
      code: "ADMIN_SESSION_REQUIRED"
    });
  });

  it("derives a stable CSRF token without mutating session state", async () => {
    const sessionId = "session-1";
    const tokenHash = sha256("session-token");
    const csrfToken = csrfTokenForSession(sessionId, tokenHash);
    expect(csrfTokenForSession(sessionId, tokenHash)).toBe(csrfToken);
    expect(csrfTokenForSession("session-2", tokenHash)).not.toBe(csrfToken);

    const session = {
      sessionId,
      adminId: "admin-1",
      role: "SUPERADMIN",
      csrfHash: sha256("legacy-random-token"),
      tokenHash
    };
    const csrfGuard = new AdminCsrfGuard();
    await expect(
      csrfGuard.canActivate(httpContext({ headers: { "x-csrf-token": csrfToken }, adminSession: session }))
    ).resolves.toBe(true);
    await expect(
      csrfGuard.canActivate(httpContext({ headers: { "x-csrf-token": "invalid" }, adminSession: session }))
    ).rejects.toMatchObject({ response: { code: "ADMIN_CSRF_INVALID" } });

    const admins = {
      rotateCsrf: () => {
        throw new Error("GET /admin/me must not rotate CSRF");
      }
    };
    const controller = new AdminController(admins as never);
    const result = controller.me({
      adminSession: session,
      adminUser: { id: "admin-1", username: "admin", role: "SUPERADMIN" }
    } as never);
    expect(result.csrfToken).toBe(csrfToken);
  });

  it("sets a hardened HttpOnly SameSite admin session cookie on login", async () => {
    const setCookie = vi.fn();
    const admins = {
      login: vi.fn(async () => ({
        token: "session-token",
        admin: { id: "admin-1", username: "admin", role: "SUPERADMIN" },
        csrfToken: "csrf-token",
        expiresAt: new Date(Date.now() + 60_000).toISOString()
      })),
      logout: vi.fn()
    };
    const controller = new AdminController(admins as never);
    const result = await controller.login(
      { username: "admin", password: "password", totpCode: "123456" },
      { setCookie } as never
    );
    expect(result).toMatchObject({ csrfToken: "csrf-token" });
    expect(setCookie).toHaveBeenCalledWith(
      "admin_session",
      "session-token",
      expect.objectContaining({
        path: "/",
        httpOnly: true,
        sameSite: "strict",
        maxAge: expect.any(Number)
      })
    );
    const options = setCookie.mock.calls[0][2];
    expect(options.secure).toBe(process.env.NODE_ENV === "production");
  });
});

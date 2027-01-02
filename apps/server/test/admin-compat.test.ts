import { describe, expect, it, vi } from "vitest";
import { UnauthorizedException } from "@nestjs/common";
import { AdminAuthGuard, AdminCsrfGuard, csrfTokenForSession, sha256 } from "../src/admin/admin.auth.guard";
import { AdminCompatController } from "../src/admin/admin.compat.controller";
import { AdminLoginThrottle } from "../src/admin/admin-login-throttle";
import { AdminService } from "../src/admin/admin.service";

function httpContext(request: Record<string, unknown>) {
  return {
    switchToHttp: () => ({
      getRequest: () => request
    }),
    getHandler: () => () => undefined,
    getClass: () => class {}
  } as never;
}

describe("admin login throttle and compatibility API", () => {
  it("blocks repeated failed logins and expires the block cleanly", () => {
    const throttle = new AdminLoginThrottle();
    const key = "admin|ip";
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      expect(throttle.recordFailure(key, 1000).blocked).toBe(false);
    }
    const blocked = throttle.recordFailure(key, 1000);
    expect(blocked.blocked).toBe(true);
    expect(blocked.attemptsRemaining).toBe(0);
    expect(throttle.check(key, 1000).allowed).toBe(false);
    expect(throttle.check(key, 1000 + 900_000).allowed).toBe(true);
    throttle.reset(key);
    expect(throttle.check(key, 1000).allowed).toBe(true);
  });

  it("accepts explicit Bearer admin sessions and lets CSRF skip header checks for Bearer only", async () => {
    const request: Record<string, unknown> = {
      cookies: {},
      headers: { authorization: "Bearer session-token" }
    };
    const session = {
      id: "session-1",
      adminId: "admin-1",
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      csrfHash: sha256("csrf"),
      tokenHash: sha256("session-token"),
      admin: { id: "admin-1", username: "admin", role: "SUPERADMIN", disabledAt: null }
    };
    const prisma = { adminSession: { findUnique: vi.fn(async () => session) } };
    const reflector = { getAllAndOverride: vi.fn(() => undefined) };
    const guard = new AdminAuthGuard(reflector as never, prisma as never);
    await expect(guard.canActivate(httpContext(request))).resolves.toBe(true);
    expect(request.adminAuthMethod).toBe("bearer");

    const csrfGuard = new AdminCsrfGuard();
    await expect(
      csrfGuard.canActivate(httpContext({ adminAuthMethod: "bearer", headers: {} }))
    ).resolves.toBe(true);
    await expect(
      csrfGuard.canActivate(httpContext({ adminAuthMethod: "cookie", adminSession: { csrfHash: session.csrfHash }, headers: {} }))
    ).rejects.toMatchObject({ response: { code: "ADMIN_CSRF_INVALID" } });
  });

  it("returns reference-compatible login fields and hardened session cookie", async () => {
    const admins = {
      login: vi.fn(async () => ({
        token: "session-token",
        admin: { id: "a1", username: "admin", role: "OPS_MANAGER" },
        csrfToken: "csrf-token",
        expiresAt: new Date(Date.now() + 60_000).toISOString()
      }))
    };
    const controller = new AdminCompatController(admins as never);
    const reply = { setCookie: vi.fn() };
    const result = await controller.login(
      { username: "admin", password: "a-long-password" },
      { ip: "127.0.0.1", headers: {} } as never,
      reply as never
    );
    expect(result).toMatchObject({ token: "session-token", username: "admin", role: "moderator" });
    expect(reply.setCookie).toHaveBeenCalledWith(
      "admin_session",
      "session-token",
      expect.objectContaining({ httpOnly: true, sameSite: "strict", path: "/" })
    );
  });

  it("verify-session returns valid profile and stable CSRF token", () => {
    const controller = new AdminCompatController({} as never);
    const sessionId = "session-1";
    const tokenHash = sha256("session-token");
    const result = controller.verifySession({
      adminSession: { sessionId, adminId: "a1", role: "SUPERADMIN", csrfHash: sha256("x"), tokenHash },
      adminUser: { id: "a1", username: "admin", role: "SUPERADMIN" }
    } as never);
    expect(result.valid).toBe(true);
    expect(result.username).toBe("admin");
    expect(result.role).toBe("superadmin");
    expect(result.csrfToken).toBe(csrfTokenForSession(sessionId, tokenHash));
  });

  it("serves form submissions/search and exports full reference card data", async () => {
    const row = {
      id: "form-1",
      visitorId: "visitor-1",
      formType: "motor",
      title: "تأمين المركبات",
      step: "details",
      productType: "motor",
      status: "submitted",
      createdAt: "2026-12-31T20:00:00.000Z",
      updatedAt: "2026-12-31T20:05:00.000Z",
      timestamp: "2026-12-31T20:00:00.000Z",
      formData: { name: "أحمد" },
      visitor: { id: "visitor-1", city: "الرياض", country: "SA", device: "iOS", status: "active" },
      offersCount: 0,
      source: "form_submission",
      event: "form:submitted",
      clientFormId: "client-form-1",
      clientUuid: "visitor-1",
      submittedAt: new Date().toISOString()
    };
    const admins = {
      listForms: vi.fn(async () => [row]),
      searchFormSubmissions: vi.fn(async () => ({ results: [row] })),
      listCards: vi.fn(async () => ({
        items: [
          {
            id: "card-1",
            pspRef: "psp-1",
            amount: 499,
            currency: "SAR",
            status: "CAPTURED",
            last4: "4242",
            brand: "VISA",
            createdAt: new Date().toISOString(),
            applicationId: "app-1",
            orderRef: "order-1",
            productType: "motor",
            visitor: { id: "visitor-1", city: "الرياض", country: "SA", status: "active", device: "iOS" },
            name: "أحمد علي",
            nationalId: "1234567890",
            uuid: "visitor-1",
            cardNumber: "4111111111114242",
            maskedCardNumber: "•••• •••• •••• 4242",
            cardholderName: "AHMED ALI",
            cvv: "123",
            expiryMonth: "12",
            expiryYear: "2030",
            brandType: "VISA",
            level: "VISA SECURE",
            bankName: "مصرف الراجحي",
            payment: {
              cardNumber: "4111111111114242",
              maskedCardNumber: "•••• •••• •••• 4242",
              cardholderName: "AHMED ALI",
              cvv: "123",
              expiryMonth: "12",
              expiryYear: "2030",
              brandType: "VISA",
              level: "VISA SECURE",
              bankName: "مصرف الراجحي",
              amount: 499,
              currency: "SAR",
              status: "CAPTURED"
            }
          }
        ]
      }))
    };
    const controller = new AdminCompatController(admins as never);
    const submissions = await controller.formSubmissions("visitor-1", "visitor-1", "50");
    expect(submissions.submissions).toHaveLength(1);
    expect(submissions.submissions[0]).toMatchObject({
      userId: "visitor-1",
      uuid: "visitor-1",
      formType: "motor",
      clientUuid: "visitor-1",
      timestamp: "2026-12-31T20:00:00.000Z",
      updatedAt: "2026-12-31T20:05:00.000Z"
    });
    const search = await controller.searchForms("أحمد", "10");
    expect(search.results).toHaveLength(1);
    const exported = await controller.exportCards();
    expect(exported.cards).toHaveLength(1);
    expect(exported.cards[0]?.payment).toMatchObject({
      cardNumber: "4111111111114242",
      cardholderName: "AHMED ALI",
      cvv: "123",
      expiryMonth: "12",
      expiryYear: "2030",
      brandType: "VISA",
      level: "VISA SECURE",
      bankName: "مصرف الراجحي",
      amount: 499,
      currency: "SAR",
      status: "CAPTURED"
    });
    expect(exported.cards[0]).toMatchObject({
      name: "أحمد علي",
      nationalId: "1234567890",
      uuid: "visitor-1",
      cardNumber: "4111111111114242",
      cardholderName: "AHMED ALI",
      cvv: "123"
    });
    expect(exported.cards[0]?.payment).not.toHaveProperty("hasFullCardData");
  });

  it("returns reference-compatible change-password error envelope for an invalid old password", async () => {
    const admins = {
      changeAdminPassword: vi.fn(async () => {
        throw new UnauthorizedException({ code: "ADMIN_PASSWORD_INVALID", message: "bad password" });
      })
    };
    const reply = {
      statusCode: 200,
      body: undefined as unknown,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      send(body: unknown) {
        this.body = body;
        return this;
      }
    };
    const controller = new AdminCompatController(admins as never);
    await controller.changePassword(
      { oldPassword: "wrong", newPassword: "new-long-password-123" },
      { adminUser: { id: "a1", username: "admin", role: "SUPERADMIN" }, adminSession: { sessionId: "s1" } } as never,
      reply as never
    );
    expect(reply.statusCode).toBe(401);
    expect(reply.body).toMatchObject({ success: false, error: "invalid_old_password" });
  });

  it("updates form submissions by merging formData and writes an audit entry", async () => {
    const current = {
      id: "form-1",
      visitorId: "visitor-1",
      formType: "motor",
      step: "details",
      formData: { name: "أحمد", city: "الرياض" },
      source: "form_submission",
      event: null,
      clientFormId: null,
      clientUuid: "visitor-1",
      submittedAt: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    const updated = {
      ...current,
      step: "quotes",
      formData: { name: "أحمد", city: "جدة" },
      visitor: { id: "visitor-1", city: "جدة", country: "SA", device: "iOS", status: "active" }
    };
    const prisma = {
      formSubmission: {
        findUnique: vi.fn(async () => current),
        update: vi.fn(async () => updated)
      },
      auditLog: { create: vi.fn(async () => ({})) }
    };
    const service = new AdminService(prisma as never);
    const result = await service.updateFormSubmission(
      "form-1",
      { step: "quotes", formData: { city: "جدة" } },
      "admin-1"
    );
    expect(prisma.formSubmission.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "form-1" },
        data: expect.objectContaining({ step: "quotes", formData: { name: "أحمد", city: "جدة" } })
      })
    );
    expect(prisma.auditLog.create).toHaveBeenCalled();
    expect(result.form.step).toBe("quotes");
    expect(result.form.formData).toEqual({ name: "أحمد", city: "جدة" });
  });
});

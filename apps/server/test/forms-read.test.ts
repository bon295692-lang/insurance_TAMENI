import type { ExecutionContext } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { FormsController } from "../src/forms/forms.controller";
import { FormsService } from "../src/forms/forms.service";
import { VisitorSessionGuard } from "../src/session/session.guard";

function contextFor(request: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request })
  } as unknown as ExecutionContext;
}

describe("visitor form submission reads", () => {
  it("lists only the authenticated visitor's submissions with clamped pagination", async () => {
    const findMany = vi.fn(async () => [
      {
        id: "sub-1",
        visitorId: "visitor-1",
        formType: "health_care",
        step: "healthcare step1",
        formData: { UID: "1" },
        event: "health:submitted",
        clientFormId: null,
        clientUuid: "visitor-1",
        createdAt: new Date("2026-12-31T20:00:00.000Z"),
        submittedAt: new Date("2026-12-31T20:00:00.000Z")
      }
    ]);
    const service = new FormsService({ formSubmission: { findMany } } as never);
    const result = await service.listForVisitor("visitor-1", "9999");
    expect(findMany).toHaveBeenCalledWith({
      where: { visitorId: "visitor-1" },
      orderBy: { createdAt: "desc" },
      take: 200
    });
    expect(result.submissions).toEqual([
      {
        id: "sub-1",
        visitorId: "visitor-1",
        formType: "health_care",
        step: "healthcare step1",
        formData: { UID: "1" },
        event: "health:submitted",
        clientFormId: null,
        clientUuid: "visitor-1",
        createdAt: "2026-12-31T20:00:00.000Z",
        submittedAt: "2026-12-31T20:00:00.000Z"
      }
    ]);
  });

  it("requires a valid visitor session without requiring a CSRF header for GET", async () => {
    const sessions = {
      get: vi.fn(async (token: string) =>
        token === "valid-token"
          ? { visitorId: "visitor-1", csrfToken: "csrf", expiresAt: "2027-01-01T00:00:00.000Z" }
          : null
      )
    };
    const guard = new VisitorSessionGuard(sessions as never);
    await expect(guard.canActivate(contextFor({ cookies: {} }))).rejects.toMatchObject({
      response: { code: "SESSION_REQUIRED" }
    });
    await expect(guard.canActivate(contextFor({ cookies: { client_session: "missing" } }))).rejects.toMatchObject({
      response: { code: "SESSION_EXPIRED" }
    });
    const request: Record<string, unknown> = { cookies: { client_session: "valid-token" } };
    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.visitorSession).toMatchObject({ visitorId: "visitor-1" });
  });

  it("passes the session visitorId to the read service", async () => {
    const listForVisitor = vi.fn(async () => ({ submissions: [] }));
    const controller = new FormsController({ listForVisitor } as never);
    const result = await controller.list(
      { visitorSession: { visitorId: "visitor-1" } } as never,
      "50"
    );
    expect(listForVisitor).toHaveBeenCalledWith("visitor-1", "50");
    expect(result).toEqual({ submissions: [] });
  });
});

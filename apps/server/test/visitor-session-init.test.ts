import { describe, expect, it, vi } from "vitest";
import { CompatApiController } from "../src/compat/compat.controller";

const VISITOR_UUID = "11111111-1111-4111-8111-111111111111";

function createReply() {
  const headers: Record<string, unknown> = {};
  let status = 0;
  let body: Buffer | null = null;
  const reply = {
    code: vi.fn((value: number) => {
      status = value;
      return reply;
    }),
    header: vi.fn((key: string, value: unknown) => {
      headers[key.toLowerCase()] = value;
      return reply;
    }),
    send: vi.fn((value: Buffer) => {
      body = value;
      return reply;
    }),
  };
  return {
    reply,
    get status() {
      return status;
    },
    get body() {
      return body;
    },
    headers,
  };
}

describe("visitor /api/user/init session wiring", () => {
  it("registers the signed session token and sets the HttpOnly client_session cookie", async () => {
    const prisma = { siteSetting: { findUnique: vi.fn(async () => null) } };
    const sessions = {
      register: vi.fn(async (token: string, visitorId: string, csrfToken: string) => ({
        visitorId,
        csrfToken,
        expiresAt: "2027-01-01T00:00:00.000Z",
      })),
    };
    const controller = new CompatApiController(prisma as never, sessions as never);
    const request = {
      method: "POST",
      url: "/api/user/init",
      headers: {
        host: "bondata-gateway.tegaraowner.workers.dev",
        "content-type": "application/json",
        "cf-ipcountry": "SA",
      },
      body: { uuid: VISITOR_UUID },
    };
    const response = createReply();

    await controller.userInitPost(request as never, response.reply as never);

    expect(response.status).toBe(200);
    const payload = JSON.parse(response.body?.toString("utf8") ?? "{}") as {
      userInfo: { uuid: string };
      session: { csrfToken: string };
    };
    expect(payload.userInfo.uuid).toBe(VISITOR_UUID);
    expect(typeof payload.session.csrfToken).toBe("string");
    expect(payload.session.csrfToken.length).toBeGreaterThan(0);

    const token = String(response.headers["x-api-session-token"] ?? "");
    expect(token.length).toBeGreaterThan(0);
    expect(sessions.register).toHaveBeenCalledWith(token, VISITOR_UUID, payload.session.csrfToken);

    const setCookies = response.headers["set-cookie"];
    expect(Array.isArray(setCookies)).toBe(true);
    const cookieList = setCookies as string[];
    expect(cookieList.some((cookie) => cookie.includes("salama_user_uuid="))).toBe(true);
    const sessionCookie = cookieList.find((cookie) => cookie.startsWith("client_session="));
    expect(sessionCookie).toContain(`client_session=${encodeURIComponent(token)}`);
    expect(sessionCookie).toContain("Path=/");
    expect(sessionCookie).toContain("HttpOnly");
    expect(sessionCookie).toContain("SameSite=Lax");
    expect(sessionCookie).toContain("Max-Age=");
  });
});

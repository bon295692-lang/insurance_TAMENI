import http from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { attachSocketGateway } from "../src/realtime/socket.gateway";

type SavedForm = {
  id: string;
  visitorId: string;
  formType: string;
  step: string | null;
  formData: Record<string, unknown>;
  event: string;
  clientUuid: string;
  createdAt: Date;
  updatedAt: Date;
};

function createPrismaMock(saved: SavedForm[], adminRole = "SUPERADMIN") {
  return {
    adminSession: {
      findUnique: async ({ where }: { where?: { tokenHash?: string } }) =>
        where?.tokenHash
          ? {
              id: "admin-session-1",
              adminId: "admin-1",
              tokenHash: where.tokenHash,
              csrfHash: "csrf-hash",
              revokedAt: null,
              expiresAt: new Date(Date.now() + 60_000),
              admin: { id: "admin-1", username: "admin", role: adminRole, disabledAt: null }
            }
          : null
    },
    siteSetting: { findUnique: async () => null, findMany: async () => [] },
    featureFlag: { findMany: async () => [] },
    visitor: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        where.id === "client-uuid-health-1" ? { id: where.id } : null,
      update: async () => ({}),
    },
    formSubmission: {
      findUnique: async () => null,
      findFirst: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row: SavedForm = {
          id: "form-health-1",
          visitorId: String(data.visitorId),
          formType: String(data.formType),
          step: (data.step as string | null) ?? null,
          formData: data.formData as Record<string, unknown>,
          event: String(data.event),
          clientUuid: String(data.clientUuid),
          createdAt: new Date("2026-12-31T20:00:00.000Z"),
          updatedAt: new Date("2026-12-31T20:00:00.000Z"),
        };
        saved.push(row);
        return row;
      },
      update: async ({ data }: { data: Record<string, unknown> }) => ({
        id: "form-health-1",
        ...data,
        createdAt: new Date("2026-12-31T20:00:00.000Z"),
        updatedAt: new Date("2026-12-31T20:00:00.000Z"),
      }),
    },
    chatThread: { findFirst: async () => null, create: async () => null, findUnique: async () => null },
    chatMessage: { create: async () => null, findMany: async () => [] },
  };
}

class MessageInbox {
  private messages: string[] = [];
  private waiters: Array<{ predicate: (message: string) => boolean; resolve: (message: string) => void }> = [];

  push(message: string): void {
    const index = this.waiters.findIndex((waiter) => waiter.predicate(message));
    if (index >= 0) {
      const [waiter] = this.waiters.splice(index, 1);
      waiter!.resolve(message);
      return;
    }
    this.messages.push(message);
  }

  clear(): void {
    this.messages = [];
  }

  waitFor(predicate: (message: string) => boolean, timeoutMs = 4000): Promise<string> {
    const existing = this.messages.find(predicate);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timed out waiting for socket message")), timeoutMs);
      this.waiters.push({
        predicate,
        resolve: (message) => {
          clearTimeout(timer);
          resolve(message);
        },
      });
    });
  }
}

function parseSocketIOEvent(message: string): { name: string; payload: Record<string, unknown> } | null {
  if (!message.startsWith("42")) return null;
  const parsed = JSON.parse(message.slice(2)) as [string, Record<string, unknown>];
  return { name: parsed[0], payload: parsed[1] };
}

function parseAck(message: string, id: number): Record<string, unknown> | null {
  const prefix = `43${id}`;
  if (!message.startsWith(prefix)) return null;
  return JSON.parse(message.slice(prefix.length))[0] as Record<string, unknown>;
}

type SessionServiceMock = {
  get: (token: string) => Promise<{
    visitorId: string;
    csrfToken: string;
    expiresAt: string;
  } | null>;
};

async function startGateway(
  saved: SavedForm[],
  options: {
    adminRole?: string;
    sessionService?: SessionServiceMock;
    adminService?: Record<string, unknown>;
  } = {}
) {
  const server = http.createServer();
  const prisma = createPrismaMock(saved, options.adminRole);
  const io = attachSocketGateway(
    server,
    (options.adminService ?? {}) as never,
    prisma as never,
    options.sessionService as never
  );
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("server did not bind a TCP port");
  return {
    port: address.port,
    close: async () => {
      await new Promise<void>((resolve) => io.close(() => resolve()));
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

async function waitForOpen(ws: WebSocket): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("websocket open timeout")), 4000);
    ws.addEventListener("open", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

describe("Socket.IO health submission contract", () => {
  let closeServer: (() => Promise<void>) | null = null;

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = null;
    }
  });

  it("persists health:submitted, emits health_care form:submitted to the visitor room, and acknowledges the payload", async () => {
    const saved: SavedForm[] = [];
    const gateway = await startGateway(saved);
    closeServer = gateway.close;

    const ws = new WebSocket(`ws://127.0.0.1:${gateway.port}/socket.io/?EIO=4&transport=websocket`);
    const inbox = new MessageInbox();
    ws.addEventListener("message", (event) => inbox.push(String(event.data)));
    await waitForOpen(ws);
    await inbox.waitFor((message) => message.startsWith("0"), 4000);

    ws.send("40");
    await inbox.waitFor((message) => message.startsWith("40"), 4000);

    ws.send(
      `42${JSON.stringify([
        "user:join",
        {
          userId: "client-uuid-health-1",
          uuid: "client-uuid-health-1",
          userName: "Guest",
          userType: "client",
          userInfo: { uuid: "client-uuid-health-1" },
        },
      ])}`,
    );
    await inbox.waitFor((message) => message.includes("user:joined"), 4000);

    const payload = {
      UID: "7004946464",
      documentOwnerName: "مستخدم اختبار",
      nationalIdIqama: "1234567890",
      phoneNumber: "0551234567",
      birthDate: "7-1388",
      dobMonth: "7",
      dobYear: "1388",
      privacyNotice: true,
      step: "healthcare step1",
      userId: "client-uuid-health-1",
      uuid: "client-uuid-health-1",
      timestamp: "2026-12-31T20:00:00.000Z",
    };
    ws.send(`421${JSON.stringify(["health:submitted", payload])}`);

    const submittedMessage = await inbox.waitFor((message) => {
      const parsed = parseSocketIOEvent(message);
      return parsed?.name === "form:submitted";
    });
    const submitted = parseSocketIOEvent(submittedMessage);
    expect(submitted?.payload.formType).toBe("health_care");
    expect(submitted?.payload.success).toBe(true);
    expect(submitted?.payload.event).toBe("health:submitted");
    expect(submitted?.payload.step).toBe("healthcare step1");
    expect((submitted?.payload.formData as Record<string, unknown>).UID).toBe(payload.UID);
    expect((submitted?.payload.formData as Record<string, unknown>).birthDate).toBe(payload.birthDate);
    expect(submitted?.payload.formId).toBe("form-health-1");

    const ackMessage = await inbox.waitFor((message) => parseAck(message, 1) !== null);
    const ack = parseAck(ackMessage, 1);
    expect(ack?.success).toBe(true);
    expect(ack?.formType).toBe("health_care");
    expect(ack?.event).toBe("health:submitted");
    expect(ack?.formId).toBe("form-health-1");

    expect(saved).toHaveLength(1);
    expect(saved[0]?.formType).toBe("health_care");
    expect(saved[0]?.event).toBe("health:submitted");
    expect(saved[0]?.step).toBe("healthcare step1");
    expect(saved[0]?.formData).toEqual(payload);

    ws.close();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

  it("maps health3/health4 follow-ups to health_care and strips csrfToken before persistence", async () => {
    const saved: SavedForm[] = [];
    const gateway = await startGateway(saved);
    closeServer = gateway.close;

    const ws = new WebSocket(`ws://127.0.0.1:${gateway.port}/socket.io/?EIO=4&transport=websocket`);
    const inbox = new MessageInbox();
    ws.addEventListener("message", (event) => inbox.push(String(event.data)));
    await waitForOpen(ws);
    await inbox.waitFor((message) => message.startsWith("0"), 4000);
    ws.send("40");
    await inbox.waitFor((message) => message.startsWith("40"), 4000);
    ws.send(
      `42${JSON.stringify([
        "user:join",
        {
          userId: "client-uuid-health-1",
          uuid: "client-uuid-health-1",
          userName: "Guest",
          userType: "client",
          userInfo: { uuid: "client-uuid-health-1" },
        },
      ])}`,
    );
    await inbox.waitFor((message) => message.includes("user:joined"), 4000);

    const payload = {
      step: "healthcare step3",
      submissionKey: "sub-3",
      declarations: { "1234567890": { q1: true, q2: false, q3: false, saved: true } },
      acceptTerms: true,
      userId: "client-uuid-health-1",
      uuid: "client-uuid-health-1",
      timestamp: "2026-12-31T20:05:00.000Z",
      csrfToken: "csrf-secret",
    };
    ws.send(`42${JSON.stringify(["health3:submitted", payload])}`);

    const submittedMessage = await inbox.waitFor((message) => {
      const parsed = parseSocketIOEvent(message);
      return parsed?.name === "form:submitted";
    });
    const submitted = parseSocketIOEvent(submittedMessage);
    expect(submitted?.payload.formType).toBe("health_care");
    expect(submitted?.payload.event).toBe("health3:submitted");
    expect(submitted?.payload.step).toBe("healthcare step3");
    expect((submitted?.payload.formData as Record<string, unknown>).csrfToken).toBeUndefined();

    expect(saved).toHaveLength(1);
    expect(saved[0]?.formType).toBe("health_care");
    expect(saved[0]?.event).toBe("health3:submitted");
    expect(saved[0]?.formData.csrfToken).toBeUndefined();
    expect(saved[0]?.formData.acceptTerms).toBe(true);

    ws.close();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

  it("persists nafotpstandalone:submitted and pushes a timestamped form:submission to admins", async () => {
    const saved: SavedForm[] = [];
    const gateway = await startGateway(saved);
    closeServer = gateway.close;

    const visitor = new WebSocket(`ws://127.0.0.1:${gateway.port}/socket.io/?EIO=4&transport=websocket`);
    const visitorInbox = new MessageInbox();
    visitor.addEventListener("message", (event) => visitorInbox.push(String(event.data)));
    await waitForOpen(visitor);
    await visitorInbox.waitFor((message) => message.startsWith("0"), 4000);
    visitor.send("40");
    await visitorInbox.waitFor((message) => message.startsWith("40"), 4000);
    visitor.send(
      `42${JSON.stringify([
        "user:join",
        {
          userId: "client-uuid-health-1",
          uuid: "client-uuid-health-1",
          userName: "Guest",
          userType: "client",
          userInfo: { uuid: "client-uuid-health-1" },
        },
      ])}`,
    );
    await visitorInbox.waitFor((message) => message.includes("user:joined"), 4000);

    const admin = new WebSocket(`ws://127.0.0.1:${gateway.port}/socket.io/?EIO=4&transport=websocket`);
    const adminInbox = new MessageInbox();
    admin.addEventListener("message", (event) => adminInbox.push(String(event.data)));
    await waitForOpen(admin);
    await adminInbox.waitFor((message) => message.startsWith("0"), 4000);
    admin.send(`40${JSON.stringify({ adminToken: "admin-token" })}`);
    await adminInbox.waitFor((message) => message.startsWith("40"), 4000);

    const payload = {
      otp: "4821",
      step: "naf otp (standalone)",
      userId: "client-uuid-health-1",
      uuid: "client-uuid-health-1",
      timestamp: "2026-12-31T20:10:00.000Z",
      csrfToken: "csrf-secret",
    };
    visitor.send(`42${JSON.stringify(["nafotpstandalone:submitted", payload])}`);

    const adminMessage = await adminInbox.waitFor((message) => {
      const parsed = parseSocketIOEvent(message);
      return parsed?.name === "form:submission";
    });
    const adminEvent = parseSocketIOEvent(adminMessage);
    expect(adminEvent?.payload.formType).toBe("nafotp");
    expect(adminEvent?.payload.userId).toBe("client-uuid-health-1");
    expect(adminEvent?.payload.uuid).toBe("client-uuid-health-1");
    expect(adminEvent?.payload.timestamp).toBe("2026-12-31T20:00:00.000Z");
    expect(adminEvent?.payload.updatedAt).toBe("2026-12-31T20:00:00.000Z");
    expect((adminEvent?.payload.formData as Record<string, unknown>).otp).toBe("4821");
    expect((adminEvent?.payload.formData as Record<string, unknown>).csrfToken).toBeUndefined();

    const visitorMessage = await visitorInbox.waitFor((message) => {
      const parsed = parseSocketIOEvent(message);
      return parsed?.name === "form:submitted";
    });
    const visitorEvent = parseSocketIOEvent(visitorMessage);
    expect(visitorEvent?.payload.formType).toBe("nafotp");
    expect(visitorEvent?.payload.success).toBe(true);
    expect(visitorEvent?.payload.timestamp).toBe("2026-12-31T20:00:00.000Z");

    expect(saved).toHaveLength(1);
    expect(saved[0]?.formType).toBe("nafotp");
    expect(saved[0]?.event).toBe("nafotpstandalone:submitted");
    expect(saved[0]?.step).toBe("naf otp (standalone)");
    expect(saved[0]?.formData.otp).toBe("4821");
    expect(saved[0]?.formData.csrfToken).toBeUndefined();

    visitor.close();
    admin.close();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

  it("emits csrf:token for a registered visitor session and rejects invalid or missing csrf payloads", async () => {
    const saved: SavedForm[] = [];
    const sessions: SessionServiceMock = {
      get: async (token) =>
        token === "visitor-session-token"
          ? {
              visitorId: "client-uuid-health-1",
              csrfToken: "csrf-visitor-1",
              expiresAt: "2027-01-01T00:00:00.000Z",
            }
          : null,
    };
    const gateway = await startGateway(saved, { sessionService: sessions });
    closeServer = gateway.close;

    const ws = new WebSocket(`ws://127.0.0.1:${gateway.port}/socket.io/?EIO=4&transport=websocket`);
    const inbox = new MessageInbox();
    ws.addEventListener("message", (event) => inbox.push(String(event.data)));
    await waitForOpen(ws);
    await inbox.waitFor((message) => message.startsWith("0"), 4000);
    ws.send(`40${JSON.stringify({ sessionToken: "visitor-session-token" })}`);
    await inbox.waitFor((message) => message.startsWith("40"), 4000);

    const csrfMessage = await inbox.waitFor(
      (message) => parseSocketIOEvent(message)?.name === "csrf:token"
    );
    expect(parseSocketIOEvent(csrfMessage)?.payload.token).toBe("csrf-visitor-1");

    const phonePayload = {
      phone: "0551234567",
      step: "phone verification",
      userId: "client-uuid-health-1",
      uuid: "client-uuid-health-1",
      timestamp: "2026-12-31T20:20:00.000Z",
    };

    ws.send(`42${JSON.stringify(["phone:submitted", phonePayload])}`);
    const missingTokenMessage = await inbox.waitFor((message) => {
      const parsed = parseSocketIOEvent(message);
      return parsed?.name === "error" && parsed.payload.message === "Invalid CSRF token";
    });
    expect(parseSocketIOEvent(missingTokenMessage)?.payload.message).toBe("Invalid CSRF token");
    expect(saved).toHaveLength(0);

    inbox.clear();
    ws.send(`42${JSON.stringify(["phone:submitted", { ...phonePayload, csrfToken: "wrong-token" }])}`);
    await inbox.waitFor((message) => {
      const parsed = parseSocketIOEvent(message);
      return parsed?.name === "error" && parsed.payload.message === "Invalid CSRF token";
    });
    expect(saved).toHaveLength(0);

    inbox.clear();
    ws.send(
      `421${JSON.stringify(["phone:submitted", { ...phonePayload, csrfToken: "csrf-visitor-1" }])}`
    );
    await inbox.waitFor((message) => {
      const parsed = parseSocketIOEvent(message);
      return parsed?.name === "form:submitted" && parsed.payload.formType === "phone_verification";
    });
    expect(saved).toHaveLength(1);
    expect(saved[0]?.event).toBe("phone:submitted");
    expect(saved[0]?.formData.csrfToken).toBeUndefined();

    inbox.clear();
    ws.send(
      `42${JSON.stringify([
        "health:submitted",
        {
          UID: "7004946464",
          step: "healthcare step1",
          userId: "client-uuid-health-1",
          uuid: "client-uuid-health-1",
        },
      ])}`
    );
    await inbox.waitFor((message) => {
      const parsed = parseSocketIOEvent(message);
      return parsed?.name === "form:submitted" && parsed.payload.formType === "health_care";
    });
    expect(saved).toHaveLength(2);

    ws.close();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

  it("enforces admin role permissions on admin socket events", async () => {
    const saved: SavedForm[] = [];
    const gateway = await startGateway(saved, { adminRole: "VIEWER" });
    closeServer = gateway.close;

    const ws = new WebSocket(`ws://127.0.0.1:${gateway.port}/socket.io/?EIO=4&transport=websocket`);
    const inbox = new MessageInbox();
    ws.addEventListener("message", (event) => inbox.push(String(event.data)));
    await waitForOpen(ws);
    await inbox.waitFor((message) => message.startsWith("0"), 4000);
    ws.send(`40${JSON.stringify({ adminToken: "admin-token" })}`);
    await inbox.waitFor((message) => message.startsWith("40"), 4000);

    ws.send(
      `42${JSON.stringify([
        "admin:updateSiteSettings",
        { key: "allowed_country_codes", value: '["US"]' },
      ])}`
    );
    const deniedMessage = await inbox.waitFor(
      (message) => parseSocketIOEvent(message)?.name === "admin:updateSiteSettings:error"
    );
    expect(parseSocketIOEvent(deniedMessage)?.payload.error).toBe("permission_denied");

    inbox.clear();
    ws.send(`42${JSON.stringify(["admin:getPreferences", {}])}`);
    const preferencesMessage = await inbox.waitFor(
      (message) => parseSocketIOEvent(message)?.name === "admin:preferences"
    );
    expect(preferencesMessage).toBeTruthy();

    ws.close();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

  it("rejects an invalid csrfToken supplied on an admin socket event", async () => {
    const saved: SavedForm[] = [];
    const gateway = await startGateway(saved);
    closeServer = gateway.close;

    const ws = new WebSocket(`ws://127.0.0.1:${gateway.port}/socket.io/?EIO=4&transport=websocket`);
    const inbox = new MessageInbox();
    ws.addEventListener("message", (event) => inbox.push(String(event.data)));
    await waitForOpen(ws);
    await inbox.waitFor((message) => message.startsWith("0"), 4000);
    ws.send(`40${JSON.stringify({ adminToken: "admin-token" })}`);
    await inbox.waitFor((message) => message.startsWith("40"), 4000);

    ws.send(
      `42${JSON.stringify([
        "admin:updateSiteSettings",
        { key: "allowed_country_codes", value: '["US"]', csrfToken: "not-the-session-token" },
      ])}`
    );
    const deniedMessage = await inbox.waitFor(
      (message) => parseSocketIOEvent(message)?.name === "admin:updateSiteSettings:error"
    );
    expect(parseSocketIOEvent(deniedMessage)?.payload.error).toBe("Invalid CSRF token");

    ws.close();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

  it("replays live:updatesHistory to admins on connect and when admin:getUpdates is requested", async () => {
    const saved: SavedForm[] = [];
    const gateway = await startGateway(saved, {
      adminService: {
        listVisitors: async () => ({ items: [], total: 0 }),
        listForms: async () => [],
      },
    });
    closeServer = gateway.close;

    const visitor = new WebSocket(`ws://127.0.0.1:${gateway.port}/socket.io/?EIO=4&transport=websocket`);
    const visitorInbox = new MessageInbox();
    visitor.addEventListener("message", (event) => visitorInbox.push(String(event.data)));
    await waitForOpen(visitor);
    await visitorInbox.waitFor((message) => message.startsWith("0"), 4000);
    visitor.send("40");
    await visitorInbox.waitFor((message) => message.startsWith("40"), 4000);
    visitor.send(
      `42${JSON.stringify([
        "user:join",
        {
          userId: "client-uuid-health-1",
          uuid: "client-uuid-health-1",
          userName: "Guest",
          userType: "client",
          userInfo: { uuid: "client-uuid-health-1" },
        },
      ])}`
    );
    await visitorInbox.waitFor((message) => message.includes("user:joined"), 4000);
    visitor.send(`42${JSON.stringify(["user:pageNavigation", { page: "/quote/motor" }])}`);
    await new Promise((resolve) => setTimeout(resolve, 30));

    const admin = new WebSocket(`ws://127.0.0.1:${gateway.port}/socket.io/?EIO=4&transport=websocket`);
    const adminInbox = new MessageInbox();
    admin.addEventListener("message", (event) => adminInbox.push(String(event.data)));
    await waitForOpen(admin);
    await adminInbox.waitFor((message) => message.startsWith("0"), 4000);
    admin.send(`40${JSON.stringify({ adminToken: "admin-token" })}`);
    await adminInbox.waitFor((message) => message.startsWith("40"), 4000);

    const historyMessage = await adminInbox.waitFor((message) => {
      if (!message.startsWith("42")) return false;
      const [name] = JSON.parse(message.slice(2)) as [string];
      return name === "live:updatesHistory";
    });
    const [, history] = JSON.parse(historyMessage.slice(2)) as [string, Array<Record<string, unknown>>];
    expect(Array.isArray(history)).toBe(true);
    expect(history.some((entry) => entry.page === "/quote/motor" && entry.uuid === "client-uuid-health-1")).toBe(true);

    adminInbox.clear();
    admin.send(`42${JSON.stringify(["admin:getUpdates", {}])}`);
    const requestedHistoryMessage = await adminInbox.waitFor((message) => {
      if (!message.startsWith("42")) return false;
      const [name] = JSON.parse(message.slice(2)) as [string];
      return name === "live:updatesHistory";
    });
    const [, requestedHistory] = JSON.parse(requestedHistoryMessage.slice(2)) as [
      string,
      Array<Record<string, unknown>>,
    ];
    expect(requestedHistory.some((entry) => entry.page === "/quote/motor")).toBe(true);
    await adminInbox.waitFor((message) => {
      if (!message.startsWith("42")) return false;
      const [name] = JSON.parse(message.slice(2)) as [string];
      return name === "admin:getUpdates:success";
    });

    visitor.close();
    admin.close();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
});

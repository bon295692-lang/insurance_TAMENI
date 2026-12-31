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

function createPrismaMock(saved: SavedForm[]) {
  return {
    adminSession: { findUnique: async () => null },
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

async function startGateway(saved: SavedForm[]) {
  const server = http.createServer();
  const prisma = createPrismaMock(saved);
  const io = attachSocketGateway(server, {} as never, prisma as never, undefined);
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
});

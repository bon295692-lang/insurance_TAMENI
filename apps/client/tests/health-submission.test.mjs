import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  HealthSubmissionError,
  HEALTH_SUBMIT_TIMEOUT_MS,
  healthSubmissionErrorMessage,
  submitHealthStep1,
} from "../src/lib/health-submission.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

class FakeSocket {
  connected = true;
  listeners = new Map();
  emitted = [];
  throwOnEmit = false;

  on(event, handler) {
    const set = this.listeners.get(event) ?? new Set();
    set.add(handler);
    this.listeners.set(event, set);
  }

  off(event, handler) {
    if (!handler) {
      this.listeners.delete(event);
      return;
    }
    this.listeners.get(event)?.delete(handler);
    if (this.listeners.get(event)?.size === 0) this.listeners.delete(event);
  }

  emit(event, payload, ack) {
    if (this.throwOnEmit) throw new Error("emit failed");
    this.emitted.push({ event, payload, ack });
  }

  fire(event, payload) {
    for (const handler of Array.from(this.listeners.get(event) ?? [])) handler(payload);
  }

  listenerCount(event) {
    return this.listeners.get(event)?.size ?? 0;
  }
}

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
  userId: "client-uuid-1",
  uuid: "client-uuid-1",
  timestamp: "2026-12-31T20:00:00.000Z",
};

test("health step 1 emits health:submitted and resolves on the reference form:submitted event", async () => {
  const socket = new FakeSocket();
  const pending = submitHealthStep1(socket, payload, { timeoutMs: 100 });

  assert.equal(socket.emitted.length, 1);
  assert.equal(socket.emitted[0].event, "health:submitted");
  assert.deepEqual(socket.emitted[0].payload, payload);
  assert.equal(typeof socket.emitted[0].ack, "function");

  socket.fire("form:submitted", { formType: "payment", success: true });
  socket.fire("form:submitted", { formType: "health_care", success: true, formId: "form-1" });
  const response = await pending;
  assert.equal(response.formType, "health_care");
  assert.equal(response.success, true);
  assert.equal(response.formId, "form-1");
  assert.equal(socket.listenerCount("form:submitted"), 0);
  assert.equal(socket.listenerCount("error"), 0);
  assert.equal(socket.listenerCount("disconnect"), 0);
});

test("health step 1 resolves through the new acknowledgement callback even without a form:submitted event", async () => {
  const socket = new FakeSocket();
  const pending = submitHealthStep1(socket, payload, { timeoutMs: 100 });
  const ack = socket.emitted[0].ack;
  ack({ success: true, formType: "health_care", formId: "form-ack", event: "health:submitted" });
  const response = await pending;
  assert.equal(response.formId, "form-ack");
  assert.equal(socket.listenerCount("form:submitted"), 0);
  assert.equal(socket.listenerCount("disconnect"), 0);
});

test("health step 1 times out and removes all listeners instead of hanging forever", async () => {
  const socket = new FakeSocket();
  const pending = submitHealthStep1(socket, payload, { timeoutMs: 20 });
  await assert.rejects(
    () => pending,
    (error) => error instanceof HealthSubmissionError && error.code === "timeout",
  );
  assert.equal(socket.listenerCount("form:submitted"), 0);
  assert.equal(socket.listenerCount("error"), 0);
  assert.equal(socket.listenerCount("disconnect"), 0);
  assert.equal(HEALTH_SUBMIT_TIMEOUT_MS, 12000);
});

test("health step 1 rejects on explicit backend failure or server error and cleans up", async () => {
  const rejected = new FakeSocket();
  const pendingRejected = submitHealthStep1(rejected, payload, { timeoutMs: 100 });
  rejected.fire("form:submitted", { formType: "health_care", success: false });
  await assert.rejects(
    () => pendingRejected,
    (error) => error instanceof HealthSubmissionError && error.code === "rejected",
  );
  assert.equal(rejected.listenerCount("form:submitted"), 0);

  const errored = new FakeSocket();
  const pendingError = submitHealthStep1(errored, payload, { timeoutMs: 100 });
  errored.fire("error", { event: "health:submitted", message: "database unavailable" });
  await assert.rejects(
    () => pendingError,
    (error) => error instanceof HealthSubmissionError && error.code === "server_error",
  );
  assert.equal(errored.listenerCount("error"), 0);
});

test("health step 1 rejects immediately when disconnected, throws on emit, or loses the socket", async () => {
  const disconnected = new FakeSocket();
  disconnected.connected = false;
  await assert.rejects(
    () => submitHealthStep1(disconnected, payload, { timeoutMs: 100 }),
    (error) => error instanceof HealthSubmissionError && error.code === "socket_not_connected",
  );
  assert.equal(disconnected.emitted.length, 0);
  assert.equal(
    healthSubmissionErrorMessage(new HealthSubmissionError("socket_not_connected", "x")),
    "الاتصال غير متاح. يرجى المحاولة مرة أخرى.",
  );

  const throwing = new FakeSocket();
  throwing.throwOnEmit = true;
  await assert.rejects(
    () => submitHealthStep1(throwing, payload, { timeoutMs: 100 }),
    (error) => error instanceof HealthSubmissionError && error.code === "emit_failed",
  );
  assert.equal(throwing.listenerCount("form:submitted"), 0);

  const dropped = new FakeSocket();
  const pendingDrop = submitHealthStep1(dropped, payload, { timeoutMs: 100 });
  dropped.fire("disconnect", { reason: "transport close" });
  await assert.rejects(
    () => pendingDrop,
    (error) => error instanceof HealthSubmissionError && error.code === "disconnected",
  );
  assert.equal(dropped.listenerCount("disconnect"), 0);
});

test("health step 1 submit handler is bounded by try/catch/finally and uses Socket.IO, not createRequest", () => {
  const view = readFileSync(path.join(root, "src/views/HealthStep1Page.tsx"), "utf8");
  assert.match(view, /import \{[^}]*submitHealthStep1[^}]*\} from "@\/lib\/health-submission"/);
  assert.match(view, /await submitHealthStep1\(socket, payload, \{ timeoutMs: HEALTH_SUBMIT_TIMEOUT_MS \}\)/);
  assert.match(view, /\} finally \{\s*setSubmitting\(false\);\s*\}/);
  assert.match(view, /\} catch \(submitError\) \{\s*setError\(healthSubmissionErrorMessage\(submitError\)\);/);
  assert.equal(view.includes('socket.emit("health:submitted"'), false);
  assert.equal(view.includes("/api/vicinfomain/createRequest"), false);

  const helper = readFileSync(path.join(root, "src/lib/health-submission.ts"), "utf8");
  assert.match(helper, /socket\.emit\("health:submitted", payload, onAck\)/);
  assert.match(helper, /socket\.on\("form:submitted", onFormSubmitted\)/);
  assert.match(helper, /clearTimeout\(timer\)/);
  assert.match(helper, /HEALTH_SUBMIT_TIMEOUT_MS = 12_000/);

  const gateway = readFileSync(path.join(root, "..", "server", "src", "realtime", "socket.gateway.ts"), "utf8");
  assert.match(gateway, /\["health:submitted", "health_care", null\]/);
  assert.match(gateway, /emitToUser\(context, targetUuid, "form:submitted", packet\)/);
  assert.match(gateway, /rawAck\(\{\s*success: true,\s*formType: submittedType,/);
});

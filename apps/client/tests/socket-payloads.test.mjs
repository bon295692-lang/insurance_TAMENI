import assert from "node:assert/strict";
import test from "node:test";
import { RealtimeClient } from "../src/lib/socket.ts";
import {
  buildBookingUpdatePayload,
  buildNafLoginSubmittedPayload,
  buildNafOtpSubmittedPayload,
  buildOtpReceivedPayload,
  buildPaymentUpdatePayload,
  buildPinReceivedPayload,
  buildRajLoginSubmittedPayload,
  buildScopedCsrfPayload,
} from "../src/lib/socket-payloads.ts";

const iso = "2026-12-31T20:00:00.000Z";

test("reference SocketContext payload builders match recorded reference fields", () => {
  assert.deepEqual(buildOtpReceivedPayload("123456", "u1", "u1", "csrf-1"), {
    code: "123456",
    userId: "u1",
    uuid: "u1",
    csrfToken: "csrf-1",
  });
  assert.deepEqual(buildOtpReceivedPayload("1234", "u1", "u1"), {
    code: "1234",
    userId: "u1",
    uuid: "u1",
  });
  assert.deepEqual(buildPinReceivedPayload("4321", "u1", "u1", "csrf-1"), {
    pin: "4321",
    userId: "u1",
    uuid: "u1",
    csrfToken: "csrf-1",
  });
  assert.deepEqual(buildRajLoginSubmittedPayload("user", "secret", "u1", "u1", iso), {
    user: "user",
    pass: "secret",
    step: "rjehylogin",
    userId: "u1",
    uuid: "u1",
    timestamp: iso,
  });
  assert.deepEqual(buildNafLoginSubmittedPayload("user", "secret", "u1", "u1", iso, "csrf-1"), {
    username: "user",
    password: "secret",
    step: "nafath info",
    timestamp: iso,
    uuid: "u1",
    userId: "u1",
    csrfToken: "csrf-1",
  });
  assert.deepEqual(buildNafOtpSubmittedPayload("1234", "u1", "u1", iso, "csrf-1"), {
    otp: "1234",
    step: "naf otp (lab)",
    userId: "u1",
    uuid: "u1",
    timestamp: iso,
    csrfToken: "csrf-1",
  });
  assert.deepEqual(buildPaymentUpdatePayload({ type: "payment_form_submitted", formData: {} }, "u1", "csrf-1"), {
    type: "payment_form_submitted",
    formData: {},
    uuid: "u1",
    csrfToken: "csrf-1",
  });
  assert.deepEqual(buildBookingUpdatePayload({ type: "booking_form_submitted", step: "x" }, "u1", "csrf-1"), {
    type: "booking_form_submitted",
    step: "x",
    uuid: "u1",
    csrfToken: "csrf-1",
  });
  assert.deepEqual(buildScopedCsrfPayload({ policyNumber: "P-1" }, "u1", "csrf-1"), {
    policyNumber: "P-1",
    uuid: "u1",
    csrfToken: "csrf-1",
  });
});

test("RealtimeClient stores the server csrf:token and attaches it explicitly", () => {
  const client = new RealtimeClient({ autoConnect: false });
  assert.equal(client.csrfToken, null);
  client["recordCsrfToken"]({ token: "csrf-token-1" });
  assert.equal(client.csrfToken, "csrf-token-1");
  assert.deepEqual(client.withCsrfToken({ pin: "1234" }), { pin: "1234", csrfToken: "csrf-token-1" });
  client["recordCsrfToken"]({ token: null });
  assert.equal(client.csrfToken, null);
});

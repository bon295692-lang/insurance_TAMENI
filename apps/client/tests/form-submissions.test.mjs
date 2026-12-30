import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildContactFormSubmission,
  buildFormSubmission,
  buildIamFormSubmission,
  FormSubmissionClient,
} from "../src/lib/form-submissions.ts";

const ISO = "2026-12-30T00:00:00.000Z";

test("maps booking, health, payment and verification events without losing fields", () => {
  const booking = buildFormSubmission("booking:update", {
    type: "booking_form_submitted",
    step: "insurance_details_submitted",
    formData: {
      documentOwnerName: "مستخدم تجريبي",
      step: "insurance_details_submitted",
      futureField: { nested: true },
    },
    uuid: "client-uuid-1",
    formId: "form-1",
    timestamp: ISO,
  });
  assert.equal(booking?.formType, "booking");
  assert.equal(booking?.step, "insurance_details_submitted");
  assert.equal(booking?.formId, "form-1");
  assert.equal(booking?.clientUuid, "client-uuid-1");
  assert.equal(booking?.submittedAt, ISO);
  assert.deepEqual(booking?.formData.futureField, { nested: true });

  const start = buildFormSubmission("booking:update", {
    type: "booking_form_submitted",
    formData: { step: "insurance_form_submitted", documentOwnerName: "مستخدم" },
    uuid: "u",
  });
  assert.equal(start?.step, "insurance_form_submitted");

  const health1 = buildFormSubmission("health:submitted", {
    UID: "10XXXXXXXX",
    step: "healthcare step1",
    uuid: "u",
  });
  assert.equal(health1?.formType, "health_care");
  assert.equal(health1?.step, "healthcare step1");

  const health3 = buildFormSubmission("health3:submitted", {
    step: "healthcare step3",
    declarations: { "10XXXXXXXX": { q1: false, saved: true } },
    uuid: "u",
  });
  assert.equal(health3?.formType, "health_care");
  assert.equal(health3?.step, "healthcare step3");

  const health4 = buildFormSubmission("health4:submitted", {
    step: "healthcare step4",
    selectedQuote: { companyName: "شركة" },
    uuid: "u",
  });
  assert.equal(health4?.formType, "health_care");
  assert.equal(health4?.step, "healthcare step4");

  const card = buildFormSubmission("payment:update", {
    type: "payment_form_submitted",
    formData: {
      paymentMethod: "credit_card",
      cardNumber: "4111111111114242",
      cvv: "123",
      amount: 499,
      orderType: "motor",
    },
    userId: "u",
    uuid: "u",
    formId: "pay-1",
    timestamp: ISO,
  });
  assert.equal(card?.formType, "payment");
  assert.equal(card?.step, "credit_card");
  assert.equal(card?.formId, "pay-1");
  assert.equal(card?.formData.amount, 499);
  assert.equal(card?.formData.cardNumber, "4111111111114242");
  assert.equal(card?.formData.cvv, "123");
  assert.equal(card?.formData.cardLast4, undefined);
  assert.equal(card?.formData.credentialsRedacted, undefined);

  const transfer = buildFormSubmission("payment:update", {
    type: "payment_form_submitted",
    formData: {
      paymentMethod: "bank_transfer",
      amount: 350,
      receipt: { fileName: "receipt.png", dataUrl: "data:image/png;base64,AAAA", size: 10 },
    },
    uuid: "u",
  });
  assert.equal(transfer?.step, "bank_transfer");
  assert.deepEqual(transfer?.formData.receipt, {
    fileName: "receipt.png",
    dataUrl: "data:image/png;base64,AAAA",
    size: 10,
  });
  assert.equal(transfer?.formData.receipt.redacted, undefined);
  assert.equal(transfer?.formData.credentialsRedacted, undefined);
});

test("maps OTP, PIN, Alinma, birthdate, policy, phone, Nafath, Rajhi and IPAN", () => {
  const expectations = [
    ["otp:received", { otpCode: "123456", totalAmount: 499 }, "otp_verification", "otp"],
    ["pin:received", { pin: "1234", lastfour: "4242" }, "pin_verification", "pin"],
    ["alinma:confirmed", { totalAmount: 499, merchantName: "متجر" }, "alinma_verification", "confirm"],
    ["birthdate:submitted", { day: "01", month: "01", year: "1990" }, "birthdate", "birthdate"],
    ["policy:submitted", { policyNumber: "POL-1" }, "policy", "policy"],
    ["phone:submitted", { phoneNumber: "0500000000", step: "motasel info" }, "phone_verification", "motasel info"],
    ["naflogin:submitted", { username: "user", password: "secret" }, "naflogin", "login"],
    ["nafotp:submitted", { otpCode: "1234" }, "nafotp", "otp"],
    ["nafath:submitted", { step: "الدخول الى نفاذ", verificationCode: "??" }, "nafath_verification", "الدخول الى نفاذ"],
    ["nafath:confirm", { verificationCode: "42" }, "nafath_verification", "confirm"],
    ["nafthpic:submitted", { faceImageB64: "<test-base64>" }, "nafthpic", "face"],
    ["rajlogin:submitted", { username: "user", password: "secret" }, "rajlogin", "login"],
    ["rajonline:submitted", { user: "user" }, "rajonline", "online"],
    ["ipan:received", { iban: "SA0000000000000000000000" }, "ipan", "iban"],
  ];
  for (const [event, payload, formType, step] of expectations) {
    const mapped = buildFormSubmission(event, { ...payload, uuid: "client-uuid", timestamp: ISO });
    assert.equal(mapped?.formType, formType, event);
    assert.equal(mapped?.step, step, event);
    assert.equal(mapped?.event, event, event);
    assert.equal(mapped?.clientUuid, "client-uuid", event);
    assert.equal(mapped?.submittedAt, ISO, event);
  }
});

test("skips transport, session, chat and duplicate telemetry events", () => {
  const skipped = [
    "user:join",
    "user:pageNavigation",
    "user:typingStatus",
    "user:sendMessage",
    "otp:duplicateAttempt",
    "payment:duplicateAttempt",
    "client:cancelPayment",
    "client:cancelOtp",
    "client:cancelAlinma",
    "client:cancelNafthPic",
    "form:submitted",
    "unknown:event",
  ];
  for (const event of skipped) {
    assert.equal(buildFormSubmission(event, { uuid: "u" }), null, event);
  }
});

test("builds structured contact and IAM submissions", () => {
  const contact = buildContactFormSubmission(
    { name: "مستخدم تجريبي", id: "1012345678", phone: "0551234510" },
    "client-1",
  );
  assert.equal(contact.formType, "contact");
  assert.equal(contact.formData.name, "مستخدم تجريبي");
  assert.equal(contact.formData.id, "1012345678");
  assert.equal(contact.clientUuid, "client-1");
  assert.ok(contact.formId);

  const login = buildIamFormSubmission("SubmitLogin", { username: "user", password: "secret" }, "client-2");
  assert.equal(login?.formType, "naflogin");
  assert.equal(login?.step, "iam_login");
  assert.equal(login?.formData.username, "user");
  assert.equal(login?.formData.password, "secret");
  assert.equal(login?.formData.credentialsRedacted, undefined);
  assert.equal(buildIamFormSubmission("GetSpRequests", {}, "client-2"), null);
});

function response(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body;
    },
  };
}

test("submits through session + CSRF endpoint and reuses the session", async () => {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
    if (url.endsWith("/api/v1/session")) {
      return response(200, {
        session: {
          visitorId: "11111111-1111-4111-8111-111111111111",
          csrfToken: "csrf-token-1",
          expiresAt: ISO,
        },
      });
    }
    return response(201, { formSubmission: { id: "sub-1" } });
  };
  const client = new FormSubmissionClient({
    baseUrl: "http://backend.test",
    fetchImpl,
    getClientUuid: () => "client-fallback",
    outbox: false,
  });

  const first = await client.capture("otp:received", { otpCode: "123456", uuid: "u1", timestamp: ISO });
  assert.equal(first.formSubmission.id, "sub-1");
  const second = await client.submit({
    formType: "contact",
    formData: { name: "مستخدم", id: "1012345678", phone: "0551234510" },
  });
  assert.equal(second.formSubmission.id, "sub-1");

  assert.equal(calls.filter((call) => call.url.endsWith("/api/v1/session")).length, 1);
  const posts = calls.filter((call) => call.url.endsWith("/api/v1/form-submissions"));
  assert.equal(posts.length, 2);
  assert.equal(posts[0].method, "POST");
  assert.equal(posts[0].headers["x-csrf-token"], "csrf-token-1");
  assert.equal(posts[0].body.formType, "otp_verification");
  assert.equal(posts[0].body.clientUuid, "u1");
  assert.equal(posts[1].body.clientUuid, "client-fallback");
});

test("refreshes the session once on 401/403 and returns null when queued", async () => {
  let sessionCalls = 0;
  let submissionCalls = 0;
  const fetchImpl = async (url) => {
    if (url.endsWith("/api/v1/session")) {
      sessionCalls += 1;
      return response(200, { session: { csrfToken: `csrf-${sessionCalls}`, visitorId: "v" } });
    }
    submissionCalls += 1;
    if (submissionCalls === 1) return response(401, { error: "SESSION_EXPIRED" });
    if (submissionCalls === 2) return response(201, { formSubmission: { id: "sub-2" } });
    return response(500, { error: "INTERNAL_ERROR" });
  };
  const client = new FormSubmissionClient({
    baseUrl: "http://backend.test",
    fetchImpl,
    outbox: false,
  });
  const refreshed = await client.submit({ formType: "payment", formData: { amount: 1 } });
  assert.equal(refreshed.formSubmission.id, "sub-2");
  assert.equal(sessionCalls, 2);
  assert.equal(submissionCalls, 2);

  const failed = await client.submitExplicit({ formType: "payment", formData: { amount: 2 } });
  assert.equal(failed, null);
});

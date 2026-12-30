import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isSensitiveFieldKey,
  isSensitiveStorageKey,
  sanitizeForHistory,
  sanitizeFormData,
  sanitizeFormPayload,
} from "../src/lib/sensitive.ts";
import {
  readText,
  removeKey,
  purgeSensitiveStorage,
  writeText,
} from "../src/lib/storage.ts";
import { FormSubmissionClient } from "../src/lib/form-submissions.ts";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index) {
      return [...map.keys()][index] ?? null;
    },
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

function withWindow(storage, fn) {
  const previous = globalThis.window;
  globalThis.window = {
    localStorage: storage,
    location: { protocol: "https:" },
    dispatchEvent() {},
  };
  const restore = () => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  };
  try {
    const result = fn();
    if (result && typeof result.then === "function") {
      return result.finally(restore);
    }
    restore();
    return result;
  } catch (error) {
    restore();
    throw error;
  }
}

test("sanitizeFormData redacts credentials and preserves safe summaries", () => {
  const sanitized = sanitizeFormData({
    paymentMethod: "credit_card",
    amount: 499,
    cardNumber: "4111 1111 1111 4242",
    cvv: "123",
    password: "secret",
    otpCode: "123456",
    pin: "1234",
    iban: "SA0000000000000000000000",
    faceImageB64: "base64-face",
    receipt: { fileName: "receipt.png", dataUrl: "data:image/png;base64,AAAA", size: 10, type: "image/png" },
    nested: { cardholderName: "TEST USER", phoneNumber: "0500000000" },
    list: [{ otp: "999999", label: "safe" }],
  });

  assert.equal(sanitized.amount, 499);
  assert.equal(sanitized.paymentMethod, "credit_card");
  assert.equal(sanitized.cardLast4, "4242");
  assert.equal(sanitized.ibanLast4, "0000");
  assert.equal(sanitized.faceCaptured, true);
  assert.deepEqual(sanitized.receipt, {
    fileName: "receipt.png",
    size: 10,
    type: "image/png",
    redacted: true,
  });
  assert.equal(sanitized.credentialsRedacted, true);
  assert.equal(sanitized.nested.phoneNumber, "0500000000");
  assert.equal(sanitized.nested.credentialsRedacted, true);
  assert.equal(sanitized.nested.cardholderName, undefined);
  assert.equal(sanitized.list[0].label, "safe");
  assert.equal(sanitized.list[0].otp, undefined);

  const serialized = JSON.stringify(sanitized);
  for (const secret of ["4111", "secret", "123456", "base64-face", "SA0000000000000000000000", "data:image", "TEST USER", '"cvv"']) {
    assert.equal(serialized.includes(secret), false, `raw value leaked: ${secret}`);
  }
});

test("sanitizeForHistory and sanitizeFormPayload remove sensitive fields", () => {
  const history = sanitizeForHistory({
    type: "payment_form_submitted",
    formData: {
      cardNumber: "4111111111114242",
      cvv: "123",
      amount: 100,
      password: "secret",
      otp: "1234",
    },
  });
  assert.deepEqual(history, { type: "payment_form_submitted", formData: { amount: 100 } });

  const payload = sanitizeFormPayload({
    type: "naflogin:submitted",
    uuid: "u-1",
    formData: { username: "user", password: "secret", token: "abc" },
  });
  assert.equal(payload.uuid, "u-1");
  assert.equal(payload.formData.username, "user");
  assert.equal(payload.formData.password, undefined);
  assert.equal(payload.formData.token, undefined);
  assert.equal(payload.formData.credentialsRedacted, true);
});

test("sensitive storage keys stay in memory and are never persisted", () => {
  assert.equal(isSensitiveStorageKey("taam_form_outbox"), true);
  assert.equal(isSensitiveStorageKey("taam_phone_number"), true);
  assert.equal(isSensitiveStorageKey("appLanguage"), false);
  assert.equal(isSensitiveFieldKey("cardNumber"), true);
  assert.equal(isSensitiveFieldKey("futureField"), false);

  const storage = createMemoryStorage();
  withWindow(storage, () => {
    removeKey("taam_national_id");
    writeText("taam_national_id", "1012345678");
    writeText("appLanguage", "en");
    assert.equal(readText("taam_national_id"), "1012345678");
    assert.equal(readText("appLanguage"), "en");
    assert.equal(storage.getItem("taam_national_id"), null);
    assert.equal(storage.getItem("appLanguage"), "en");
    assert.deepEqual(storage.dump(), { appLanguage: "en" });
    removeKey("taam_national_id");
    assert.equal(readText("taam_national_id"), null);
  });
});

test("legacy sensitive localStorage entries migrate to memory and purge", () => {
  const storage = createMemoryStorage({
    "nafath-iam-session-v1": "legacy-session",
    "nafath_verification_code": "42",
    "custom_password_store": "secret",
    appLanguage: "ar",
  });
  withWindow(storage, () => {
    assert.equal(readText("nafath-iam-session-v1"), "legacy-session");
    assert.equal(storage.getItem("nafath-iam-session-v1"), null);

    purgeSensitiveStorage();
    const remaining = storage.dump();
    assert.deepEqual(remaining, { appLanguage: "ar" });
    assert.equal(remaining["custom_password_store"], undefined);
    assert.equal(remaining["nafath_verification_code"], undefined);
  });
});

test("FormSubmissionClient removes legacy outbox and keeps sanitized failures in memory", async () => {
  const storage = createMemoryStorage({
    taam_form_outbox: JSON.stringify([{ formType: "payment", formData: { cardNumber: "4111111111114242", cvv: "123" } }]),
    salama_client_uuid: "client-from-storage",
    appLanguage: "ar",
  });
  await withWindow(storage, async () => {
    const client = new FormSubmissionClient({
      baseUrl: "http://backend.test",
      fetchImpl: async () => {
        throw new Error("network down");
      },
      outbox: true,
    });
    assert.equal(storage.getItem("taam_form_outbox"), null);

    const result = await client.capture("payment:update", {
      type: "payment_form_submitted",
      formData: {
        paymentMethod: "credit_card",
        cardNumber: "4111111111114242",
        cvv: "123",
        amount: 250,
      },
      uuid: "u-1",
      timestamp: "2026-12-30T00:00:00.000Z",
    });
    assert.equal(result, null);
    assert.deepEqual(storage.dump(), {
      salama_client_uuid: "client-from-storage",
      appLanguage: "ar",
    });

    // Flush should attempt delivery from the sanitized in-memory queue only.
    const payloads = [];
    const recovered = new FormSubmissionClient({
      baseUrl: "http://backend.test",
      fetchImpl: async (url, init = {}) => {
        if (url.endsWith("/api/v1/session")) {
          return { ok: true, status: 200, async json() { return { session: { csrfToken: "csrf-1" } }; } };
        }
        payloads.push(JSON.parse(init.body));
        return { ok: true, status: 201, async json() { return { formSubmission: { id: "sub-1" } }; } };
      },
      getClientUuid: () => "client-1",
      outbox: false,
    });
    const ok = await recovered.capture("otp:received", {
      otpCode: "123456",
      uuid: "u-1",
      timestamp: "2026-12-30T00:00:00.000Z",
    });
    assert.equal(ok.formSubmission.id, "sub-1");
    assert.equal(payloads.length, 1);
    const serialized = JSON.stringify(payloads[0]);
    assert.equal(serialized.includes("123456"), false);
    assert.equal(payloads[0].formData.credentialsRedacted, true);
  });
});

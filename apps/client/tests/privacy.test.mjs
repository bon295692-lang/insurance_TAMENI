import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  buildFormSubmission,
  buildIamFormSubmission,
  FormSubmissionClient,
} from "../src/lib/form-submissions.ts";
import {
  STORAGE_KEYS,
  getOrCreateUuid,
  initializePersistentStorage,
  markUserVisited,
  migrateLegacyStorage,
  persistBlockedCardPrefixes,
  persistUserProfile,
  readCookie,
  readIamSession,
  readJSON,
  readNafathFace,
  readSessionText,
  readText,
  removeKey,
  removeSessionKey,
  saveIamSession,
  saveNafathFace,
  saveUuid,
  writeJSON,
  writeSessionText,
  writeText,
  writeCookie,
} from "../src/lib/storage.ts";

const here = path.dirname(fileURLToPath(import.meta.url));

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

function createCookieDocument() {
  const jar = new Map();
  const rawWrites = [];
  return {
    jar,
    rawWrites,
    document: {
      get cookie() {
        return [...jar.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
      },
      set cookie(raw) {
        rawWrites.push(String(raw));
        const [pair, ...attrs] = String(raw).split(";").map((part) => part.trim());
        const index = pair.indexOf("=");
        if (index <= 0) return;
        const key = pair.slice(0, index);
        const value = pair.slice(index + 1);
        const expired = attrs.some((attr) => /^max-age=0$/i.test(attr));
        if (expired || value === "") jar.delete(key);
        else jar.set(key, value);
      },
    },
  };
}

function withBrowser(env, fn) {
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  const cookieDoc = env.document ?? createCookieDocument();
  globalThis.window = {
    localStorage: env.localStorage,
    sessionStorage: env.sessionStorage ?? createMemoryStorage(),
    location: { protocol: "https:" },
    dispatchEvent() {},
  };
  globalThis.document = cookieDoc.document;
  const restore = () => {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  };
  try {
    const result = fn(cookieDoc);
    if (result && typeof result.then === "function") return result.finally(restore);
    restore();
    return result;
  } catch (error) {
    restore();
    throw error;
  }
}

test("client-side data redaction has been removed; raw form payloads pass through verbatim", () => {
  assert.equal(existsSync(path.join(here, "../src/lib/sensitive.ts")), false);

  const card = buildFormSubmission("payment:update", {
    type: "payment_form_submitted",
    formData: {
      paymentMethod: "credit_card",
      cardNumber: "4111 1111 1111 4242",
      cvv: "123",
      cardholderName: "TEST USER",
      expiryMonth: "12",
      expiryYear: "2030",
      amount: 499,
    },
    uuid: "u-1",
    formId: "pay-1",
    timestamp: "2026-12-30T00:00:00.000Z",
  });
  assert.equal(card?.formData.cardNumber, "4111 1111 1111 4242");
  assert.equal(card?.formData.cvv, "123");
  assert.equal(card?.formData.cardholderName, "TEST USER");
  assert.equal(card?.formData.cardLast4, undefined);
  assert.equal(card?.formData.credentialsRedacted, undefined);

  const transfer = buildFormSubmission("payment:update", {
    type: "payment_form_submitted",
    formData: {
      paymentMethod: "bank_transfer",
      amount: 350,
      iban: "SA0000000000000000000000",
      receipt: { fileName: "receipt.png", dataUrl: "data:image/png;base64,AAAA", size: 10 },
    },
    uuid: "u-1",
  });
  assert.equal(transfer?.formData.iban, "SA0000000000000000000000");
  assert.deepEqual(transfer?.formData.receipt, {
    fileName: "receipt.png",
    dataUrl: "data:image/png;base64,AAAA",
    size: 10,
  });
  assert.equal(transfer?.formData.receipt.redacted, undefined);
  assert.equal(transfer?.formData.credentialsRedacted, undefined);

  const login = buildIamFormSubmission(
    "SubmitLogin",
    { username: "user", password: "secret", iamToken: "token-1", faceImageB64: "raw-face" },
    "u-1",
  );
  assert.equal(login?.formData.username, "user");
  assert.equal(login?.formData.password, "secret");
  assert.equal(login?.formData.iamToken, "token-1");
  assert.equal(login?.formData.faceImageB64, "raw-face");
  assert.equal(login?.formData.credentialsRedacted, undefined);
});

test("all browser storage keys persist raw values exactly in localStorage and sessionStorage", () => {
  const localStorage = createMemoryStorage();
  const sessionStorage = createMemoryStorage();
  withBrowser({ localStorage, sessionStorage }, () => {
    writeText(STORAGE_KEYS.phoneNumber, "0500000000");
    writeText(STORAGE_KEYS.nationalId, "1012345678");
    writeText(STORAGE_KEYS.nafathIamSession, "raw-iam-session");
    writeText(STORAGE_KEYS.nafathVerificationCode, "42");
    writeJSON(STORAGE_KEYS.motorAppData, { phone: "0500000000", raw: true });
    assert.equal(readText(STORAGE_KEYS.phoneNumber), "0500000000");
    assert.equal(readText(STORAGE_KEYS.nationalId), "1012345678");
    assert.equal(readText(STORAGE_KEYS.nafathIamSession), "raw-iam-session");
    assert.equal(readText(STORAGE_KEYS.nafathVerificationCode), "42");
    assert.deepEqual(readJSON(STORAGE_KEYS.motorAppData, null), { phone: "0500000000", raw: true });
    assert.equal(localStorage.getItem(STORAGE_KEYS.phoneNumber), "0500000000");
    assert.equal(localStorage.getItem(STORAGE_KEYS.nafathIamSession), "raw-iam-session");
    removeKey(STORAGE_KEYS.phoneNumber);
    assert.equal(readText(STORAGE_KEYS.phoneNumber), null);

    writeSessionText(STORAGE_KEYS.apiSessionToken, "api-token-raw");
    assert.equal(sessionStorage.getItem(STORAGE_KEYS.apiSessionToken), "api-token-raw");
    assert.equal(sessionStorage.getItem("salama_csrf_token"), null);
    removeSessionKey(STORAGE_KEYS.apiSessionToken);
    assert.equal(readSessionText(STORAGE_KEYS.apiSessionToken), null);
  });
});

test("legacy browser data migrates to reference keys without deleting or truncating records", () => {
  const legacyOutbox = JSON.stringify([
    { formType: "payment", formData: { cardNumber: "4111111111114242", cvv: "123" } },
  ]);
  const localStorage = createMemoryStorage({
    user_uuid: "legacy-uuid",
    clientUuid: "legacy-client-uuid",
    cardtype: JSON.stringify("mada"),
    "invoiceOfferEndsAt:v1": "1700000000000",
    nafath_face_b64: "raw-face-base64",
    formBlocklist: JSON.stringify(["A"]),
    formBlocklistEnabled: "true",
    taam_form_outbox: legacyOutbox,
    custom_password_store: "secret-kept",
  });
  const cookieDoc = createCookieDocument();
  withBrowser({ localStorage, document: cookieDoc }, () => {
    const before = localStorage.length;
    const result = migrateLegacyStorage();
    const after = localStorage.dump();

    assert.equal(after[STORAGE_KEYS.userUuid], "legacy-uuid");
    assert.equal(after[STORAGE_KEYS.clientUuid], "legacy-client-uuid");
    assert.equal(after[STORAGE_KEYS.brandType], JSON.stringify("mada"));
    assert.equal(after[STORAGE_KEYS.invoiceOfferEndsAt], "1700000000000");
    assert.equal(after[STORAGE_KEYS.nafathFaceB64], "raw-face-base64");
    assert.equal(after[STORAGE_KEYS.formBlocklist], JSON.stringify(["A"]));
    assert.equal(after[STORAGE_KEYS.formBlocklistEnabled], "1");
    assert.equal(after[STORAGE_KEYS.formOutbox], legacyOutbox);
    // No legacy record deleted or overwritten.
    assert.equal(after.user_uuid, "legacy-uuid");
    assert.equal(after.cardtype, JSON.stringify("mada"));
    assert.equal(after["invoiceOfferEndsAt:v1"], "1700000000000");
    assert.equal(after.taam_form_outbox, legacyOutbox);
    assert.equal(after.custom_password_store, "secret-kept");
    assert.ok(localStorage.length >= before);
    assert.ok(result.copiedKeys.includes("user_uuid->salama_user_uuid"));
    assert.ok(result.copiedKeys.includes("cardtype->brandType"));
    assert.ok(result.copiedKeys.includes("invoiceOfferEndsAt:v1->invoiceOfferEndsAt:v2"));
    assert.ok(result.syncedCookies.includes("salama_user_uuid"));

    assert.equal(readCookie("salama_user_uuid"), "legacy-uuid");
    assert.ok(cookieDoc.jar.has("salama_user_uuid"));
    assert.ok(cookieDoc.jar.has("salama_user_visited"));
    assert.equal(localStorage.getItem(STORAGE_KEYS.userVisited), null);
    initializePersistentStorage();
    assert.deepEqual(localStorage.dump(), after);
  });
});

test("reference UUID, profile, visited and blocked-prefix storage lifecycle matches artifacts", () => {
  const localStorage = createMemoryStorage();
  const sessionStorage = createMemoryStorage();
  const cookieDoc = createCookieDocument();
  withBrowser({ localStorage, sessionStorage, document: cookieDoc }, () => {
    const generated = getOrCreateUuid();
    assert.match(generated, /^[0-9a-f-]{36}$/i);
    assert.equal(readCookie(STORAGE_KEYS.userUuid), generated);
    assert.equal(localStorage.getItem(STORAGE_KEYS.clientUuid), generated);
    assert.equal(localStorage.getItem(STORAGE_KEYS.userUuid), null);

    saveUuid("visitor-uuid", "2026-12-30T00:00:00.000Z");
    assert.equal(readCookie(STORAGE_KEYS.userUuid), "visitor-uuid");
    assert.equal(readCookie(STORAGE_KEYS.userFirstVisit), "2026-12-30T00:00:00.000Z");
    assert.equal(localStorage.getItem(STORAGE_KEYS.userUuid), "visitor-uuid");
    assert.equal(localStorage.getItem(STORAGE_KEYS.clientUuid), null);

    persistUserProfile({
      uuid: "visitor-uuid",
      visitTime: "2026-12-30T00:00:00.000Z",
      ip: "1.2.3.4",
      country: "Saudi Arabia",
      countryCode: "SA",
      city: "الرياض",
      region: "الرياض",
      blocked: false,
      isChatEnabled: true,
    });
    assert.equal(readCookie(STORAGE_KEYS.userIp), "1.2.3.4");
    assert.equal(readCookie(STORAGE_KEYS.userCountryCode), "SA");
    assert.equal(readCookie(STORAGE_KEYS.userCity), "الرياض");
    assert.equal(readCookie(STORAGE_KEYS.chatEnabled), "1");
    assert.equal(localStorage.getItem(STORAGE_KEYS.userIp), null);
    assert.equal(localStorage.getItem(STORAGE_KEYS.chatEnabled), null);

    persistBlockedCardPrefixes(["400000", "512345"]);
    assert.equal(readCookie(STORAGE_KEYS.blockedCardPrefixes), JSON.stringify(["400000", "512345"]));
    assert.equal(localStorage.getItem(STORAGE_KEYS.blockedCardPrefixes), null);

    markUserVisited();
    assert.ok(readCookie(STORAGE_KEYS.userVisited));
    assert.equal(localStorage.getItem(STORAGE_KEYS.userVisited), null);
    const rawCookie = cookieDoc.rawWrites.find((entry) => entry.startsWith("salama_user_uuid="));
    assert.match(rawCookie, /; Path=\/; Max-Age=31536000; SameSite=Lax$/);
    assert.equal(rawCookie.includes("Secure"), false);
    assert.equal(rawCookie.includes("HttpOnly"), false);

    writeCookie(STORAGE_KEYS.chatEnabled, "0");
    assert.equal(readCookie(STORAGE_KEYS.chatEnabled), "0");
  });
});

test("IAM session, face and PIN reference mirrors stay raw across both storage layers", () => {
  const localStorage = createMemoryStorage();
  const sessionStorage = createMemoryStorage();
  withBrowser({ localStorage, sessionStorage }, () => {
    saveIamSession({ token: "tok", transId: "tr", id: "id", username: "user" });
    assert.deepEqual(readIamSession(), { token: "tok", transId: "tr", id: "id", username: "user" });
    assert.ok(sessionStorage.getItem(STORAGE_KEYS.nafathIamSession));
    assert.ok(localStorage.getItem(STORAGE_KEYS.nafathIamSession));
    saveIamSession(null);
    assert.equal(sessionStorage.getItem(STORAGE_KEYS.nafathIamSession), null);
    assert.equal(localStorage.getItem(STORAGE_KEYS.nafathIamSession), null);

    const face = "data:image/jpeg;base64,/9j/RAW+FACE==";
    saveNafathFace(face);
    assert.equal(readNafathFace(), face);
    assert.equal(sessionStorage.getItem(STORAGE_KEYS.nafathFaceB64), face);
    assert.equal(localStorage.getItem(STORAGE_KEYS.nafathFaceB64), face);
  });
});

test("FormSubmissionClient keeps raw payloads in the persistent outbox without persisting CSRF", async () => {
  const localStorage = createMemoryStorage();
  const sessionStorage = createMemoryStorage();
  await withBrowser({ localStorage, sessionStorage }, async () => {
    const failing = new FormSubmissionClient({
      baseUrl: "http://backend.test",
      fetchImpl: async (url) => {
        if (url.endsWith("/api/v1/session")) {
          return { ok: true, status: 200, async json() { return { session: { csrfToken: "csrf-1" } }; } };
        }
        return { ok: false, status: 500, async json() { return { error: "down" }; } };
      },
      getClientUuid: () => "client-1",
      outbox: true,
    });

    const failed = await failing.capture("payment:update", {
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
    assert.equal(failed, null);
    assert.equal(sessionStorage.getItem("salama_csrf_token"), null);
    assert.equal(sessionStorage.length, 0);
    const queued = JSON.parse(localStorage.getItem("taam_form_outbox"));
    assert.equal(queued.length, 1);
    assert.equal(queued[0].formData.cardNumber, "4111111111114242");
    assert.equal(queued[0].formData.cvv, "123");
    assert.equal(queued[0].formData.cardLast4, undefined);
    assert.equal(queued[0].formData.credentialsRedacted, undefined);

    const payloads = [];
    const recovered = new FormSubmissionClient({
      baseUrl: "http://backend.test",
      fetchImpl: async (url, init = {}) => {
        if (url.endsWith("/api/v1/session")) {
          return { ok: true, status: 200, async json() { return { session: { csrfToken: "csrf-2" } }; } };
        }
        payloads.push(JSON.parse(init.body));
        return { ok: true, status: 201, async json() { return { formSubmission: { id: "sub-1" } }; } };
      },
      getClientUuid: () => "client-1",
      outbox: true,
    });
    const ok = await recovered.capture("payment:update", {
      type: "payment_form_submitted",
      formData: { paymentMethod: "credit_card", cardNumber: "4111111111119999", cvv: "999", amount: 99 },
      uuid: "u-1",
      timestamp: "2026-12-30T00:00:00.000Z",
    });
    assert.equal(ok.formSubmission.id, "sub-1");
    assert.equal(payloads.length, 2);
    assert.equal(payloads[0].formData.cardNumber, "4111111111114242");
    assert.equal(payloads[0].formData.cvv, "123");
    assert.equal(payloads[1].formData.cardNumber, "4111111111119999");
    assert.deepEqual(JSON.parse(localStorage.getItem("taam_form_outbox")), []);
  });
});

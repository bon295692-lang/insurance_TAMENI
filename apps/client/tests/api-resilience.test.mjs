import { test } from "node:test";
import assert from "node:assert/strict";
import { createInsuranceApiClient, ApiContractError, ApiHttpError } from "../src/lib/api/client.ts";
import { API_HEADERS, API_STORAGE_KEYS } from "../src/lib/api/protocol.ts";

const UUID_A = "11111111-1111-4111-8111-111111111111";
const UUID_B = "22222222-2222-4222-8222-222222222222";
const BROWSER_INFO = {
  browser: "Chrome",
  browserVersion: "131",
  os: "Android",
  device: "Desktop",
  userAgent: "resilience-test",
  language: "ar-SA",
  languages: ["ar-SA"],
  platform: "Linux",
  screenWidth: 1280,
  screenHeight: 720,
  timezone: "UTC",
};
const VALID_USER_RESPONSE = {
  userInfo: {
    uuid: UUID_A,
    visitTime: "2026-12-29T20:00:00.000Z",
    ip: "127.0.0.1",
    country: "Saudi Arabia",
    countryCode: "SA",
  },
  isChatEnabled: true,
};

function jsonResponse(body, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

test("breinit uses the audited 4-attempt GET schedule and succeeds on later attempt", async () => {
  const sleeps = [];
  const calls = [];
  let count = 0;
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    sleepImpl: (ms) => {
      sleeps.push(ms);
    },
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      count += 1;
      if (count === 1) return jsonResponse({ error: "unavailable" }, { status: 503 });
      if (count === 2) throw new TypeError("network down");
      if (count === 3) return jsonResponse({ error: "geo_not_allowed", message: "blocked" }, { status: 403 });
      return jsonResponse(true);
    },
  });
  assert.equal(await api.breinit(), true);
  assert.equal(calls.length, 4);
  assert.deepEqual(sleeps, [400, 900, 1500]);
  for (const call of calls) {
    assert.equal(call.url, "http://api.test/breinit");
    assert.equal(call.init.method, "GET");
    assert.equal(call.init.cache, "no-store");
    assert.equal(call.init.credentials, "include");
    assert.equal(new Headers(call.init.headers).get("accept"), "*/*");
  }
});

test("breinit stops after four failures and tolerates non-JSON 200 while rejecting ok:false", async () => {
  const sleeps = [];
  let attempts = 0;
  const failing = createInsuranceApiClient({
    baseUrl: "http://api.test",
    sleepImpl: (ms) => {
      sleeps.push(ms);
    },
    fetchImpl: async () => {
      attempts += 1;
      return jsonResponse({ error: "geo_not_allowed", message: "blocked" }, { status: 403 });
    },
  });
  assert.equal(await failing.breinit(), false);
  assert.equal(attempts, 4);
  assert.deepEqual(sleeps, [400, 900, 1500]);

  const fallbackSleeps = [];
  let fallbackAttempts = 0;
  const fallback = createInsuranceApiClient({
    baseUrl: "http://api.test",
    sleepImpl: (ms) => {
      fallbackSleeps.push(ms);
    },
    fetchImpl: async () => {
      fallbackAttempts += 1;
      return new Response("OK", { status: 200, headers: { "content-type": "text/plain" } });
    },
  });
  assert.equal(await fallback.breinit(), true);
  assert.equal(fallbackAttempts, 1);
  assert.deepEqual(fallbackSleeps, []);

  const okFalse = createInsuranceApiClient({
    baseUrl: "http://api.test",
    fetchImpl: async () => jsonResponse({ ok: false }),
  });
  assert.equal(await okFalse.breinit(), false);

  let timeoutAttempts = 0;
  const timeoutApi = createInsuranceApiClient({
    baseUrl: "http://api.test",
    sleepImpl: () => {},
    fetchImpl: async () => {
      timeoutAttempts += 1;
      throw new DOMException("Timed out", "AbortError");
    },
  });
  assert.equal(await timeoutApi.breinit(), false);
  assert.equal(timeoutAttempts, 4);
});

test("initUser retries 500/recaptcha/429 with deterministic 400/800/1200ms backoff and refreshes token", async () => {
  const sleeps = [];
  const requests = [];
  let storedToken = "old-session-token";
  let attempts = 0;
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    getSessionToken: () => storedToken,
    setSessionToken: (value) => {
      storedToken = value;
    },
    getRecaptchaToken: async (action) => {
      assert.equal(action, "api_init");
      return "recaptcha-fixed";
    },
    sleepImpl: (ms) => {
      sleeps.push(ms);
    },
    fetchImpl: async (url, init) => {
      requests.push({ url, init, body: JSON.parse(String(init?.body)) });
      attempts += 1;
      if (attempts === 1) return jsonResponse({ error: "internal_error" }, { status: 500 });
      if (attempts === 2) {
        return jsonResponse({ error: "recaptcha_required", message: "captcha required" }, { status: 403 });
      }
      if (attempts === 3) return jsonResponse({ error: "rate_limited" }, { status: 429 });
      return jsonResponse(VALID_USER_RESPONSE, {
        headers: { [API_HEADERS.sessionToken]: "  new-session-token  " },
      });
    },
  });
  const result = await api.initUser({ uuid: UUID_A, browserInfo: BROWSER_INFO });
  assert.equal(result.userInfo.uuid, UUID_A);
  assert.equal(attempts, 4);
  assert.deepEqual(sleeps, [400, 800, 1200]);
  assert.equal(storedToken, "new-session-token");

  for (const request of requests) {
    assert.equal(request.url, "http://api.test/api/user/init");
    assert.equal(request.init.method, "POST");
    assert.equal(request.init.credentials, "include");
    assert.equal(request.body.uuid, UUID_A);
    assert.equal(request.body.browserInfo.timezone, "UTC");
  }
  const firstHeaders = new Headers(requests[0].init.headers);
  assert.equal(firstHeaders.get(API_HEADERS.sessionToken), "old-session-token");
  assert.equal(firstHeaders.get(API_HEADERS.recaptchaToken), "recaptcha-fixed");
  // The second attempt still carries the old token; the 403 recaptcha response clears it.
  const secondHeaders = new Headers(requests[1].init.headers);
  assert.equal(secondHeaders.get(API_HEADERS.sessionToken), "old-session-token");
  assert.equal(secondHeaders.get(API_HEADERS.recaptchaToken), "recaptcha-fixed");
  const thirdHeaders = new Headers(requests[2].init.headers);
  assert.equal(thirdHeaders.get(API_HEADERS.sessionToken), null);
  const fourthHeaders = new Headers(requests[3].init.headers);
  assert.equal(fourthHeaders.get(API_HEADERS.sessionToken), null);
});

test("initUser clears token on recaptcha_misconfigured and exhausts retries with the typed error", async () => {
  const sleeps = [];
  let storedToken = "old-token";
  let attempts = 0;
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    getSessionToken: () => storedToken,
    setSessionToken: (value) => {
      storedToken = value;
    },
    sleepImpl: (ms) => {
      sleeps.push(ms);
    },
    fetchImpl: async () => {
      attempts += 1;
      return jsonResponse(
        { error: "recaptcha_misconfigured", message: "captcha misconfigured" },
        { status: 403 },
      );
    },
  });
  await assert.rejects(
    () => api.initUser({ uuid: UUID_A, browserInfo: BROWSER_INFO }),
    (error) => {
      assert.ok(error instanceof ApiHttpError);
      assert.equal(error.status, 403);
      assert.equal(error.code, "recaptcha_misconfigured");
      assert.equal(error.message, "captcha misconfigured");
      return true;
    },
  );
  assert.equal(attempts, 4);
  assert.deepEqual(sleeps, [400, 800, 1200]);
  assert.equal(storedToken, null);
});

test("initUser retries transient failures to four attempts and throws the final error class", async () => {
  const sleeps = [];
  let attempts = 0;
  const serverError = createInsuranceApiClient({
    baseUrl: "http://api.test",
    sleepImpl: (ms) => {
      sleeps.push(ms);
    },
    fetchImpl: async () => {
      attempts += 1;
      return jsonResponse({ error: "internal_error", message: "down" }, { status: 500 });
    },
  });
  await assert.rejects(
    () => serverError.initUser({ uuid: UUID_A, browserInfo: BROWSER_INFO }),
    (error) => error instanceof ApiHttpError && error.status === 500 && error.code === "internal_error",
  );
  assert.equal(attempts, 4);
  assert.deepEqual(sleeps, [400, 800, 1200]);

  const networkSleeps = [];
  let networkAttempts = 0;
  const networkError = createInsuranceApiClient({
    baseUrl: "http://api.test",
    sleepImpl: (ms) => {
      networkSleeps.push(ms);
    },
    fetchImpl: async () => {
      networkAttempts += 1;
      throw new TypeError("fetch failed");
    },
  });
  await assert.rejects(
    () => networkError.initUser({ uuid: UUID_A, browserInfo: BROWSER_INFO }),
    (error) => error instanceof TypeError && error.message === "fetch failed",
  );
  assert.equal(networkAttempts, 4);
  assert.deepEqual(networkSleeps, [400, 800, 1200]);
});

test("initUser stops immediately on geo/country restrictions and non-retryable 4xx envelopes", async () => {
  for (const item of [
    { status: 403, body: { error: "geo_not_allowed", message: "Region blocked" } },
    { status: 403, body: { error: "country_not_allowed", message: "Country blocked" } },
    { status: 400, body: { error: "invalid_request", message: "Bad payload" } },
    { status: 401, body: { error: "unauthorized", message: "No session" } },
    { status: 404, body: { error: "not_found", message: "Missing" } },
  ]) {
    let attempts = 0;
    const sleeps = [];
    let storedToken = "keep-token";
    const api = createInsuranceApiClient({
      baseUrl: "http://api.test",
      getSessionToken: () => storedToken,
      setSessionToken: (value) => {
        storedToken = value;
      },
      sleepImpl: (ms) => {
        sleeps.push(ms);
      },
      fetchImpl: async () => {
        attempts += 1;
        return jsonResponse(item.body, { status: item.status });
      },
    });
    await assert.rejects(
      () => api.initUser({ uuid: UUID_A, browserInfo: BROWSER_INFO }),
      (error) => {
        assert.ok(error instanceof ApiHttpError);
        assert.equal(error.status, item.status);
        assert.equal(error.code, item.body.error);
        return true;
      },
    );
    assert.equal(attempts, 1, item.body.error);
    assert.deepEqual(sleeps, [], item.body.error);
    if (item.body.error === "geo_not_allowed" || item.body.error === "country_not_allowed") {
      assert.equal(storedToken, "keep-token");
    }
  }
});

test("initUser validates the request contract before any network call", async () => {
  let fetchCalls = 0;
  const sleeps = [];
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    sleepImpl: (ms) => {
      sleeps.push(ms);
    },
    fetchImpl: async () => {
      fetchCalls += 1;
      return jsonResponse(VALID_USER_RESPONSE);
    },
  });
  for (const input of [
    { uuid: "   ", browserInfo: BROWSER_INFO },
    { uuid: UUID_A, browserInfo: { ...BROWSER_INFO, screenWidth: -1 } },
    { uuid: UUID_A },
    { uuid: UUID_A, browserInfo: BROWSER_INFO, extra: true },
  ]) {
    await assert.rejects(
      () => api.initUser(input),
      (error) => error instanceof ApiContractError && error.path === "/api/user/init",
    );
  }
  assert.equal(fetchCalls, 0);
  assert.deepEqual(sleeps, []);
});

test("health timeout aborts the fetch signal deterministically and does not retry", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  let aborted = false;
  let capturedSignal = null;
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    timeoutMs: 50,
    fetchImpl: async (_url, init) => {
      calls += 1;
      capturedSignal = init.signal;
      return await new Promise((_resolve, reject) => {
        init.signal.addEventListener(
          "abort",
          () => {
            aborted = true;
            reject(new DOMException("The operation was aborted.", "AbortError"));
          },
          { once: true },
        );
      });
    },
  });
  const pending = api.health();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls, 1);
  t.mock.timers.tick(49);
  await Promise.resolve();
  assert.equal(aborted, false);
  t.mock.timers.tick(1);
  await assert.rejects(
    () => pending,
    (error) => error instanceof DOMException && error.name === "AbortError",
  );
  assert.equal(aborted, true);
  assert.equal(capturedSignal.aborted, true);
  assert.equal(calls, 1);
  t.mock.timers.reset();
});

test("initUser timeout uses initTimeoutMs (not timeoutMs) and respects initAttempts", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  let aborted = false;
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    timeoutMs: 1000,
    initTimeoutMs: 25,
    initAttempts: 1,
    fetchImpl: async (_url, init) => {
      calls += 1;
      return await new Promise((_resolve, reject) => {
        init.signal.addEventListener(
          "abort",
          () => {
            aborted = true;
            reject(new DOMException("The operation was aborted.", "AbortError"));
          },
          { once: true },
        );
      });
    },
  });
  const pending = api.initUser({ uuid: UUID_A, browserInfo: BROWSER_INFO });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls, 1);
  t.mock.timers.tick(24);
  await Promise.resolve();
  assert.equal(aborted, false);
  t.mock.timers.tick(1);
  await assert.rejects(
    () => pending,
    (error) => error instanceof DOMException && error.name === "AbortError",
  );
  assert.equal(aborted, true);
  assert.equal(calls, 1);
  t.mock.timers.reset();
});

test("successful requests clear their timeout timer so the signal never aborts later", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let capturedSignal = null;
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    timeoutMs: 50,
    fetchImpl: async (_url, init) => {
      capturedSignal = init.signal;
      return jsonResponse({ ok: true, allowIam: false });
    },
  });
  const result = await api.health();
  assert.equal(result.ok, true);
  assert.equal(capturedSignal.aborted, false);
  t.mock.timers.tick(500);
  await Promise.resolve();
  assert.equal(capturedSignal.aborted, false);
  t.mock.timers.reset();
});

test("session token lifecycle: captured from init, attached to later calls, refreshed from headers, recaptcha gated", async () => {
  let storedToken = null;
  const recaptchaActions = [];
  const seen = [];
  let responseCount = 0;
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    getSessionToken: () => storedToken,
    setSessionToken: (value) => {
      storedToken = value;
    },
    getUuid: () => UUID_A,
    getCsrfToken: () => "csrf-1",
    getRecaptchaToken: async (action) => {
      recaptchaActions.push(action);
      return `recaptcha-${action}`;
    },
    fetchImpl: async (url, init) => {
      const path = url.replace("http://api.test", "");
      seen.push({ path, headers: new Headers(init?.headers), init, body: init?.body });
      responseCount += 1;
      if (path === "/api/user/init") {
        assert.equal(new Headers(init.headers).get(API_HEADERS.recaptchaToken), "recaptcha-api_init");
        assert.equal(new Headers(init.headers).get(API_HEADERS.sessionToken), null);
        return jsonResponse(VALID_USER_RESPONSE, {
          headers: { [API_HEADERS.sessionToken]: "session-1" },
        });
      }
      if (path === "/api/health") {
        // First health refreshes the token; second health verifies the refreshed token is attached.
        if (responseCount === 2) {
          return jsonResponse({ ok: true, allowIam: false }, {
            headers: { [API_HEADERS.sessionToken]: "session-2" },
          });
        }
        return jsonResponse({ ok: true, allowIam: false });
      }
      if (path === "/api/chat/enabled") return jsonResponse({ isChatEnabled: 1 });
      if (path === "/api/vicinfomain/captcha") {
        return jsonResponse({ sessionId: "s", captchaUuid: "c", imageB64: "abc" });
      }
      if (path === "/api/iam") return jsonResponse({ Code: "OK", Success: true });
      throw new Error(`unexpected ${path}`);
    },
  });

  await api.initUser({ uuid: UUID_A, browserInfo: BROWSER_INFO });
  assert.equal(storedToken, "session-1");
  assert.deepEqual(recaptchaActions, ["api_init"]);

  await api.health();
  assert.equal(storedToken, "session-2");
  await api.health();
  await api.chatEnabled();
  await api.captcha();

  const initCall = seen.find((item) => item.path === "/api/user/init");
  assert.equal(initCall.headers.get(API_HEADERS.sessionToken), null);
  const healthCalls = seen.filter((item) => item.path === "/api/health");
  assert.equal(healthCalls.length, 2);
  assert.equal(healthCalls[0].headers.get(API_HEADERS.sessionToken), "session-1");
  assert.equal(healthCalls[1].headers.get(API_HEADERS.sessionToken), "session-2");
  for (const call of healthCalls) {
    assert.equal(call.headers.get(API_HEADERS.clientUuid), UUID_A);
    assert.equal(call.headers.get(API_HEADERS.csrfToken), "csrf-1");
    assert.equal(call.headers.get(API_HEADERS.recaptchaToken), null);
  }
  const chatCall = seen.find((item) => item.path === "/api/chat/enabled");
  assert.equal(chatCall.headers.get(API_HEADERS.sessionToken), "session-2");
  assert.equal(chatCall.headers.get(API_HEADERS.recaptchaToken), null);
  assert.equal(chatCall.body, undefined);
  const captchaCall = seen.find((item) => item.path === "/api/vicinfomain/captcha");
  assert.equal(captchaCall.headers.get(API_HEADERS.sessionToken), "session-2");
  assert.equal(captchaCall.headers.get(API_HEADERS.recaptchaToken), null);
  // health/chat/captcha did not request a new reCAPTCHA token while session token existed.
  assert.deepEqual(recaptchaActions, ["api_init"]);

  await api.iam({ envelope: { Action: "GetSpRequests", Parameters: {} } });
  const iamCall = seen.find((item) => item.path === "/api/iam");
  assert.equal(iamCall.headers.get(API_HEADERS.sessionToken), "session-2");
  assert.equal(iamCall.headers.get(API_HEADERS.recaptchaToken), "recaptcha-iam_request");
  assert.ok(iamCall.headers.get(API_HEADERS.labSessionId));
  assert.equal(
    iamCall.headers.get(API_HEADERS.labSessionId),
    JSON.parse(String(iamCall.body)).labSessionId,
  );
  assert.deepEqual(recaptchaActions, ["api_init", "iam_request"]);
});

test("default browser storage lifecycle reads/writes/removes session token, uuid and csrf", async () => {
  const originalSessionStorage = globalThis.sessionStorage;
  const originalLocalStorage = globalThis.localStorage;
  const makeStorage = () => {
    const map = new Map();
    return {
      getItem: (key) => (map.has(key) ? map.get(key) : null),
      setItem: (key, value) => map.set(key, String(value)),
      removeItem: (key) => map.delete(key),
      clear: () => map.clear(),
    };
  };
  const fakeSession = makeStorage();
  const fakeLocal = makeStorage();
  fakeSession.setItem(API_STORAGE_KEYS.sessionToken, "stored-session");
  fakeSession.setItem("salama_csrf_token", "stored-csrf");
  fakeLocal.setItem(API_STORAGE_KEYS.userUuid, UUID_A);
  Object.defineProperty(globalThis, "sessionStorage", {
    value: fakeSession,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "localStorage", {
    value: fakeLocal,
    configurable: true,
    writable: true,
  });
  try {
    const seenHeaders = [];
    let requestCount = 0;
    const api = createInsuranceApiClient({
      baseUrl: "http://api.test",
      fetchImpl: async (url, init) => {
        requestCount += 1;
        seenHeaders.push({ url, headers: new Headers(init?.headers) });
        if (url.endsWith("/api/health")) {
          return jsonResponse({ ok: true, allowIam: false }, {
            headers: { [API_HEADERS.sessionToken]: "refreshed-session" },
          });
        }
        if (url.endsWith("/api/user/init")) {
          return jsonResponse(
            { error: "recaptcha_required", message: "captcha required" },
            { status: 403 },
          );
        }
        throw new Error("unexpected url");
      },
    });
    await api.health();
    assert.equal(fakeSession.getItem(API_STORAGE_KEYS.sessionToken), "refreshed-session");
    assert.equal(seenHeaders[0].headers.get(API_HEADERS.sessionToken), "stored-session");
    assert.equal(seenHeaders[0].headers.get(API_HEADERS.clientUuid), UUID_A);
    assert.equal(seenHeaders[0].headers.get(API_HEADERS.csrfToken), "stored-csrf");
    await api.health();
    assert.equal(seenHeaders[1].headers.get(API_HEADERS.sessionToken), "refreshed-session");

    const clearingApi = createInsuranceApiClient({
      baseUrl: "http://api.test",
      initAttempts: 1,
      fetchImpl: async () =>
        jsonResponse({ error: "recaptcha_required", message: "captcha required" }, { status: 403 }),
    });
    await assert.rejects(() => clearingApi.initUser({ uuid: UUID_A, browserInfo: BROWSER_INFO }));
    assert.equal(fakeSession.getItem(API_STORAGE_KEYS.sessionToken), null);
    assert.ok(requestCount >= 2);
  } finally {
    if (originalSessionStorage === undefined) delete globalThis.sessionStorage;
    else {
      Object.defineProperty(globalThis, "sessionStorage", {
        value: originalSessionStorage,
        configurable: true,
        writable: true,
      });
    }
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else {
      Object.defineProperty(globalThis, "localStorage", {
        value: originalLocalStorage,
        configurable: true,
        writable: true,
      });
    }
  }
});

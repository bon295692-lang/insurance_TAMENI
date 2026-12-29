import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ApiErrorBodySchema,
  BreinitSuccessSchema,
  CaptchaResponseSchema,
  ChatEnabledResponseSchema,
  CorsNotAllowedErrorSchema,
  GeoNotAllowedErrorSchema,
  HealthResponseSchema,
  IamActionSchema,
  IamRequestSchema,
  IamResponseSchema,
  IamSubmitLoginParametersSchema,
  IamSubmitOtpParametersSchema,
  SocketCsrfTokenEventSchema,
  SocketPublicSettingsSchema,
  SocketUserBlockedEventSchema,
  SocketUserJoinPayloadSchema,
  UserInitRequestSchema,
  UserInitResponseSchema,
  VehicleCreateRequestSchema,
  VehicleCreateResponseSchema,
  isCorsNotAllowedError,
  isGeoNotAllowedError,
  normalizeChatFlag,
  normalizeSequenceNumber,
} from "../src/lib/api/contracts.ts";
import {
  handleBreinit,
  handleCaptchaGet,
  handleChatEnabledGet,
  handleChatEnabledPost,
  handleCreateRequestPost,
  handleHealthGet,
  handleIamGet,
  handleIamPost,
  handleUserInitGet,
  handleUserInitPost,
} from "../src/lib/api/local-routes.ts";
import {
  ApiContractError,
  ApiHttpError,
  createInsuranceApiClient,
} from "../src/lib/api/client.ts";
import {
  API_HEADERS,
  API_STORAGE_KEYS,
  BREINIT_RETRY_DELAYS_MS,
  USER_INIT_RETRY_DELAYS_MS,
} from "../src/lib/api/protocol.ts";

const UUID_A = "11111111-1111-4111-8111-111111111111";
const UUID_B = "22222222-2222-4222-8222-222222222222";

const BROWSER_INFO = {
  browser: "Chrome",
  browserVersion: "131.0.6778.33",
  os: "Android",
  device: "Desktop",
  userAgent: "Mozilla/5.0 (audit-contract-test)",
  language: "ar-SA",
  languages: ["ar-SA", "en-US"],
  platform: "Linux x86_64",
  screenWidth: 1280,
  screenHeight: 720,
  timezone: "UTC",
};

const GEO_ERROR = {
  error: "geo_not_allowed",
  message: "This service is only available from allowed regions.",
  country: "SG",
};

const CORS_ERROR = {
  error: "cors_not_allowed",
  message: "Origin not in CORS_ALLOWED_ORIGINS",
};

function jsonRequest(url, body, headers = {}) {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function jsonResponse(body, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

// ---------------------------------------------------------------------------
// Protocol / schema contracts
// ---------------------------------------------------------------------------

test("protocol constants match audited retry schedules and header names", () => {
  assert.deepEqual([...BREINIT_RETRY_DELAYS_MS], [0, 400, 900, 1500]);
  assert.deepEqual([...USER_INIT_RETRY_DELAYS_MS], [0, 400, 800, 1200]);
  assert.equal(API_HEADERS.sessionToken, "X-Api-Session-Token");
  assert.equal(API_HEADERS.recaptchaToken, "X-Recaptcha-Token");
  assert.equal(API_STORAGE_KEYS.sessionToken, "salama_api_session_token");
});

test("audited geo/cors error bodies parse and are recognized", () => {
  assert.equal(GeoNotAllowedErrorSchema.safeParse(GEO_ERROR).success, true);
  assert.equal(GeoNotAllowedErrorSchema.safeParse(CORS_ERROR).success, false);
  assert.equal(CorsNotAllowedErrorSchema.safeParse(CORS_ERROR).success, true);
  assert.equal(isGeoNotAllowedError(GEO_ERROR), true);
  assert.equal(isGeoNotAllowedError(CORS_ERROR), false);
  assert.equal(isCorsNotAllowedError(CORS_ERROR), true);
  assert.equal(isCorsNotAllowedError(GEO_ERROR), false);
  assert.equal(ApiErrorBodySchema.safeParse({ error: "invalid_request", message: "bad" }).success, true);
});

test("breinit success schema accepts true or ok:true and rejects other bodies", () => {
  assert.equal(BreinitSuccessSchema.safeParse(true).success, true);
  assert.equal(BreinitSuccessSchema.safeParse({ ok: true, service: "taameeni-client" }).success, true);
  assert.equal(BreinitSuccessSchema.safeParse({ ok: false }).success, false);
  assert.equal(BreinitSuccessSchema.safeParse("true").success, false);
});

test("user init request schema matches captured current-bundle payload", () => {
  const captured = { browserInfo: BROWSER_INFO, uuid: UUID_A };
  const parsed = UserInitRequestSchema.parse(captured);
  assert.equal(parsed.uuid, UUID_A);
  assert.equal(parsed.browserInfo.timezone, "UTC");
  assert.equal(UserInitRequestSchema.safeParse({ ...captured, action: "extra" }).success, false);
  assert.equal(
    UserInitRequestSchema.safeParse({ ...captured, browserInfo: { ...BROWSER_INFO, screenWidth: -1 } }).success,
    false,
  );
  assert.equal(UserInitRequestSchema.safeParse({ uuid: "", browserInfo: BROWSER_INFO }).success, false);
});

test("user init response schema requires userInfo.uuid and accepts chat flag variants", () => {
  const response = {
    userInfo: {
      uuid: UUID_A,
      visitTime: "2026-12-29T20:00:00.000Z",
      ip: "127.0.0.1",
      country: "Saudi Arabia",
      countryCode: "SA",
    },
    isChatEnabled: "1",
    blockedCardPrefixes: ["400000"],
  };
  assert.equal(UserInitResponseSchema.safeParse(response).success, true);
  assert.equal(normalizeChatFlag("1"), true);
  assert.equal(normalizeChatFlag(1), true);
  assert.equal(normalizeChatFlag(true), true);
  assert.equal(normalizeChatFlag("0"), false);
  assert.equal(
    UserInitResponseSchema.safeParse({ userInfo: { ...response.userInfo, uuid: "" } }).success,
    false,
  );
});

test("health, chat enabled and captcha schemas enforce audited required fields", () => {
  assert.equal(HealthResponseSchema.safeParse({ ok: true, allowIam: false }).success, true);
  assert.equal(HealthResponseSchema.safeParse({ status: "ok" }).success, false);
  assert.equal(ChatEnabledResponseSchema.safeParse({ isChatEnabled: "1" }).success, true);
  assert.equal(ChatEnabledResponseSchema.safeParse({ isChatEnabled: false }).success, true);
  assert.equal(CaptchaResponseSchema.safeParse({ sessionId: "s", captchaUuid: "u", imageB64: "abc" }).success, true);
  assert.equal(
    CaptchaResponseSchema.safeParse({ sessionId: "s", captchaUuid: "u", imageDataUrl: "data:image/svg+xml;base64,abc" }).success,
    true,
  );
  assert.equal(CaptchaResponseSchema.safeParse({ sessionId: "s", captchaUuid: "u" }).success, false);
});

test("vehicle request/response schemas capture audited normalization and statuses", () => {
  const request = VehicleCreateRequestSchema.parse({
    jcaptcha: " 1234 ",
    captchaUuid: "cap-uuid",
    vicinfomainSessionId: "sess-id",
    sequenceNumber: " 1234-56_78 ",
  });
  assert.equal(request.jcaptcha, "1234");
  assert.equal(normalizeSequenceNumber(request.sequenceNumber), "12345678");
  assert.equal(
    VehicleCreateRequestSchema.safeParse({ jcaptcha: "1234", captchaUuid: "c", vicinfomainSessionId: "s", sequenceNumber: "" }).success,
    false,
  );
  const success = VehicleCreateResponseSchema.parse({
    status: "success",
    request: {
      vehicleMaker: "تويوتا",
      vehicleModel: "كامري",
      modelYear: "2024",
      vin: "JTDBR32E123",
      customId: "",
      plateInfo: { plateNumber: "ABC 1234" },
    },
  });
  assert.equal(success.status, "success");
  assert.equal(
    VehicleCreateResponseSchema.safeParse({ status: "invalid_captcha", errorCode: "invalid.recaptcha" }).success,
    true,
  );
  assert.equal(VehicleCreateResponseSchema.safeParse({ status: "unknown_status" }).success, false);
});

test("IAM schemas cover all six audited actions and response envelopes", () => {
  for (const action of [
    "SubmitLogin",
    "SubmitOtp",
    "SubmitPinActivation",
    "SubmitFaceActivation",
    "GetSpRequests",
    "AcceptSpRequest",
  ]) {
    assert.equal(IamActionSchema.safeParse(action).success, true);
    assert.equal(
      IamRequestSchema.safeParse({
        envelope: { Action: action, Parameters: {} },
        allowLive: false,
        labSessionId: "lab-1",
        uuid: UUID_A,
      }).success,
      true,
    );
  }
  assert.equal(IamActionSchema.safeParse("UnknownAction").success, false);
  assert.equal(IamSubmitLoginParametersSchema.parse({ username: "demo", password: "pw" }).username, "demo");
  assert.equal(IamSubmitOtpParametersSchema.safeParse({ otp: 123456 }).success, true);
  const response = IamResponseSchema.parse({
    Code: "OK",
    Success: true,
    token: "tok",
    transId: "NAF-1",
    id: "id-1",
    data: {
      Code: "OK",
      activationInfo: { action: "Next", data: { step: "Otp", remainingRetries: 3 } },
      requestInfo: { action: "Next", data: { step: "Otp", metaData: { entity: "Nafath" } } },
    },
  });
  assert.equal(response.Code, "OK");
  assert.equal(response.data?.activationInfo?.data?.step, "Otp");
});

test("socket event schemas cover audited join/csrf/block/public-settings payloads", () => {
  assert.equal(SocketCsrfTokenEventSchema.safeParse({ token: "csrf" }).success, true);
  assert.equal(SocketCsrfTokenEventSchema.safeParse({}).success, false);
  assert.equal(
    SocketUserJoinPayloadSchema.safeParse({ userId: UUID_A, userName: "Guest", userType: "client", userInfo: {} }).success,
    true,
  );
  assert.equal(SocketUserJoinPayloadSchema.safeParse({ userId: UUID_A, userName: "Guest", userType: "admin" }).success, false);
  assert.equal(SocketUserBlockedEventSchema.safeParse({ message: "blocked", countryCode: "SA" }).success, true);
  assert.equal(SocketPublicSettingsSchema.safeParse({ formBlocklistEnabled: true }).success, true);
});

// ---------------------------------------------------------------------------
// Local API handler contract tests (same code used by Next route handlers)
// ---------------------------------------------------------------------------

test("GET /breinit handler matches audited success contract", async () => {
  const response = handleBreinit();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /application\/json/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const payload = await response.json();
  assert.equal(BreinitSuccessSchema.safeParse(payload).success, true);
});

test("POST /api/user/init validates body, sets session token and cookies", async () => {
  const response = await handleUserInitPost(
    jsonRequest("http://localhost/api/user/init", {
      uuid: UUID_A,
      browserInfo: BROWSER_INFO,
    }),
  );
  assert.equal(response.status, 200);
  assert.ok(response.headers.get(API_HEADERS.sessionToken));
  const cookies = response.headers.get("set-cookie") ?? "";
  for (const name of ["salama_user_uuid", "salama_user_first_visit", "isChatEnabled", "blockedCardPrefixes"]) {
    assert.match(cookies, new RegExp(`${name}=`));
  }
  const payload = await response.json();
  assert.equal(UserInitResponseSchema.safeParse(payload).success, true);
  assert.equal(payload.userInfo.uuid, UUID_A);
  assert.equal(payload.userInfo.timezone, undefined);
  assert.equal(payload.userInfo.browserInfo.timezone, "UTC");
});

test("POST /api/user/init honors existing cookie UUID and rejects invalid payloads", async () => {
  const existing = await handleUserInitPost(
    jsonRequest(
      "http://localhost/api/user/init",
      { uuid: UUID_B, browserInfo: BROWSER_INFO },
      { cookie: `salama_user_uuid=${UUID_A}` },
    ),
  );
  const existingPayload = await existing.json();
  assert.equal(existingPayload.userInfo.uuid, UUID_A);

  const invalid = await handleUserInitPost(
    jsonRequest("http://localhost/api/user/init", {
      uuid: UUID_A,
      browserInfo: { ...BROWSER_INFO, screenWidth: -1 },
    }),
  );
  assert.equal(invalid.status, 400);
  const invalidPayload = await invalid.json();
  assert.equal(invalidPayload.error, "invalid_request");
  assert.equal(ApiErrorBodySchema.safeParse(invalidPayload).success, true);

  const malformed = await handleUserInitPost(
    jsonRequest("http://localhost/api/user/init", "{broken json"),
  );
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error, "invalid_request");

  // Legacy local smoke compatibility: uuid-only POST still initializes.
  const legacy = await handleUserInitPost(
    jsonRequest("http://localhost/api/user/init", { uuid: UUID_A }),
  );
  assert.equal(legacy.status, 200);
  const legacyPayload = await legacy.json();
  assert.equal(UserInitResponseSchema.safeParse(legacyPayload).success, true);
  assert.equal(legacyPayload.userInfo.uuid, UUID_A);
});

test("GET /api/user/init remains a compatible legacy route", async () => {
  const response = handleUserInitGet(new Request("http://localhost/api/user/init"));
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(UserInitResponseSchema.safeParse(payload).success, true);
  assert.ok(payload.userInfo.uuid);
});

test("GET /api/health exposes audited ok/allowIam contract and legacy fields", async () => {
  const response = handleHealthGet();
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(HealthResponseSchema.safeParse(payload).success, true);
  assert.equal(payload.ok, true);
  assert.equal(typeof payload.allowIam, "boolean");
  assert.equal(payload.iam.mode, "sandbox");
});

test("GET/POST /api/chat/enabled return audited isChatEnabled field", async () => {
  for (const response of [handleChatEnabledGet(), handleChatEnabledPost()]) {
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(ChatEnabledResponseSchema.safeParse(payload).success, true);
    assert.equal(payload.enabled, payload.isChatEnabled);
  }
});

test("GET /api/vicinfomain/captcha returns contract fields and a data URL", async () => {
  const first = await handleCaptchaGet().json();
  const second = await handleCaptchaGet().json();
  assert.equal(CaptchaResponseSchema.safeParse(first).success, true);
  assert.notEqual(first.sessionId, second.sessionId);
  assert.ok(first.imageB64);
  assert.match(first.imageDataUrl, /^data:image\/svg\+xml;base64,/);
});

test("POST /api/vicinfomain/createRequest covers success, captcha, not-found and invalid cases", async () => {
  const validBody = {
    jcaptcha: "1234",
    captchaUuid: "cap-1",
    vicinfomainSessionId: "sess-1",
    sequenceNumber: "1234-56_78",
  };
  const success = await handleCreateRequestPost(
    jsonRequest("http://localhost/api/vicinfomain/createRequest", validBody),
  );
  assert.equal(success.status, 200);
  const successPayload = await success.json();
  assert.equal(VehicleCreateResponseSchema.safeParse(successPayload).success, true);
  assert.equal(successPayload.status, "success");
  assert.ok(successPayload.request.vehicleMaker);
  assert.ok(successPayload.request.vehicleModel);
  assert.ok(successPayload.request.vin);
  assert.equal(successPayload.raw.sequenceNumber, "12345678");

  const badCaptcha = await (
    await handleCreateRequestPost(
      jsonRequest("http://localhost/api/vicinfomain/createRequest", { ...validBody, jcaptcha: "9999" }),
    )
  ).json();
  assert.equal(badCaptcha.status, "invalid_captcha");
  assert.equal(badCaptcha.errorCode, "invalid.recaptcha");

  const notFound = await (
    await handleCreateRequestPost(
      jsonRequest("http://localhost/api/vicinfomain/createRequest", {
        ...validBody,
        sequenceNumber: "0000000000",
      }),
    )
  ).json();
  assert.equal(notFound.status, "vehicle_not_found");
  assert.equal(notFound.errorCode, "vehicle.info.does.not.exist");

  const incomplete = await (
    await handleCreateRequestPost(
      jsonRequest("http://localhost/api/vicinfomain/createRequest", { jcaptcha: "1234" }),
    )
  ).json();
  assert.equal(incomplete.status, "failed");
  assert.equal(incomplete.errorCode, "invalid.data");

  const malformed = await handleCreateRequestPost(
    jsonRequest("http://localhost/api/vicinfomain/createRequest", "not-json"),
  );
  assert.equal(malformed.status, 400);
});

test("GET/POST /api/iam covers login/OTP/error contracts", async () => {
  const info = await handleIamGet().json();
  assert.equal(IamActionSchema.array().safeParse(info.supportedActions).success, true);

  const loginResponse = await handleIamPost(
    jsonRequest("http://localhost/api/iam", {
      envelope: {
        Action: "SubmitLogin",
        Parameters: { username: "demo", password: "secret" },
      },
      allowLive: false,
      labSessionId: "lab-1",
      uuid: UUID_A,
    }),
  );
  assert.equal(loginResponse.status, 200);
  const login = await loginResponse.json();
  assert.equal(IamResponseSchema.safeParse(login).success, true);
  assert.equal(login.Code, "OK");
  assert.equal(login.Success, true);
  assert.equal(login.data.activationInfo.data.step, "Otp");

  const badOtp = await (
    await handleIamPost(
      jsonRequest("http://localhost/api/iam", {
        envelope: { Action: "SubmitOtp", Parameters: { otp: 0 } },
      }),
    )
  ).json();
  assert.equal(badOtp.Code, "F025");
  assert.equal(badOtp.Success, false);
  assert.equal(IamResponseSchema.safeParse(badOtp).success, true);

  const unknown = await handleIamPost(
    jsonRequest("http://localhost/api/iam", {
      envelope: { Action: "DeleteEverything", Parameters: {} },
    }),
  );
  assert.equal(unknown.status, 400);

  const malformed = await handleIamPost(jsonRequest("http://localhost/api/iam", "not-json"));
  assert.equal(malformed.status, 400);
});

// ---------------------------------------------------------------------------
// Client API layer contract tests (mock fetch, no network)
// ---------------------------------------------------------------------------

test("client breinit retries four attempts on failure and accepts true/ok:true", async () => {
  const calls = [];
  const failing = createInsuranceApiClient({
    baseUrl: "http://api.test",
    breinitRetryDelaysMs: [0, 0, 0, 0],
    fetchImpl: async (url, init) => {
      calls.push({ url, method: init?.method });
      return jsonResponse(GEO_ERROR, { status: 403 });
    },
  });
  assert.equal(await failing.breinit(), false);
  assert.equal(calls.length, 4);
  assert.deepEqual(calls[0], { url: "http://api.test/breinit", method: "GET" });

  let count = 0;
  const succeeding = createInsuranceApiClient({
    baseUrl: "http://api.test",
    breinitRetryDelaysMs: [0, 0, 0, 0],
    fetchImpl: async () => {
      count += 1;
      return jsonResponse(count === 1 ? true : { ok: true, service: "taameeni-client" });
    },
  });
  assert.equal(await succeeding.breinit(), true);
  assert.equal(await succeeding.breinit(), true);
  assert.equal(count, 2);
});

test("client initUser sends audited payload, stores session token, and includes recaptcha", async () => {
  let storedToken = null;
  const requests = [];
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    getSessionToken: () => storedToken,
    setSessionToken: (value) => {
      storedToken = value;
    },
    getRecaptchaToken: async (action) => {
      assert.equal(action, "api_init");
      return "stub-recaptcha";
    },
    initRetryDelaysMs: [0, 0, 0, 0],
    fetchImpl: async (url, init) => {
      requests.push({ url, init, body: JSON.parse(String(init?.body)) });
      return jsonResponse(
        {
          userInfo: {
            uuid: UUID_A,
            visitTime: "2026-12-29T20:00:00.000Z",
            ip: "127.0.0.1",
            country: "Saudi Arabia",
            countryCode: "SA",
          },
          isChatEnabled: "1",
        },
        { headers: { [API_HEADERS.sessionToken]: "session-token-1" } },
      );
    },
  });
  const payload = await api.initUser({ uuid: UUID_A, browserInfo: BROWSER_INFO });
  assert.equal(payload.userInfo.uuid, UUID_A);
  assert.equal(storedToken, "session-token-1");
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, "http://api.test/api/user/init");
  assert.equal(requests[0].init.method, "POST");
  assert.equal(requests[0].init.credentials, "include");
  assert.equal(requests[0].body.uuid, UUID_A);
  assert.equal(requests[0].body.browserInfo.browser, "Chrome");
  const headers = new Headers(requests[0].init.headers);
  assert.equal(headers.get("content-type"), "application/json");
  assert.equal(headers.get(API_HEADERS.recaptchaToken), "stub-recaptcha");
});

test("client initUser retries recaptcha errors, clears session token and stops on geo errors", async () => {
  let storedToken = "old-token";
  let attempts = 0;
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    initAttempts: 2,
    initRetryDelaysMs: [0, 0],
    getSessionToken: () => storedToken,
    setSessionToken: (value) => {
      storedToken = value;
    },
    fetchImpl: async () => {
      attempts += 1;
      if (attempts === 1) {
        return jsonResponse(
          { error: "recaptcha_required", message: "captcha required" },
          { status: 403 },
        );
      }
      return jsonResponse({
        userInfo: {
          uuid: UUID_B,
          visitTime: "2026-12-29T20:00:00.000Z",
          ip: "127.0.0.1",
          country: "Saudi Arabia",
          countryCode: "SA",
        },
      });
    },
  });
  const payload = await api.initUser({ uuid: UUID_B, browserInfo: BROWSER_INFO });
  assert.equal(payload.userInfo.uuid, UUID_B);
  assert.equal(attempts, 2);
  assert.equal(storedToken, null);

  let geoAttempts = 0;
  const geoApi = createInsuranceApiClient({
    baseUrl: "http://api.test",
    initRetryDelaysMs: [0, 0, 0, 0],
    fetchImpl: async () => {
      geoAttempts += 1;
      return jsonResponse(GEO_ERROR, { status: 403 });
    },
  });
  await assert.rejects(
    () => geoApi.initUser({ uuid: UUID_A, browserInfo: BROWSER_INFO }),
    (error) => {
      assert.ok(error instanceof ApiHttpError);
      assert.equal(error.status, 403);
      assert.equal(error.code, "geo_not_allowed");
      assert.equal(isGeoNotAllowedError(error.body), true);
      return true;
    },
  );
  assert.equal(geoAttempts, 1);
});

test("client health/chat/captcha/vehicle/iam use expected methods, paths and headers", async () => {
  const seen = [];
  let storedToken = "session-token-1";
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    getSessionToken: () => storedToken,
    setSessionToken: (value) => {
      storedToken = value;
    },
    getUuid: () => UUID_A,
    getCsrfToken: () => "csrf-token-1",
    getRecaptchaToken: async () => "stub-recaptcha",
    fetchImpl: async (url, init) => {
      const path = url.replace("http://api.test", "");
      seen.push({ path, method: init?.method, headers: new Headers(init?.headers), body: init?.body });
      if (path === "/api/health") return jsonResponse({ ok: true, allowIam: false });
      if (path === "/api/chat/enabled") return jsonResponse({ isChatEnabled: 1 });
      if (path === "/api/vicinfomain/captcha") {
        return jsonResponse({
          sessionId: "sess-1",
          captchaUuid: "cap-1",
          imageB64: "abc",
          imageDataUrl: "data:image/svg+xml;base64,abc",
        });
      }
      if (path === "/api/vicinfomain/createRequest") {
        return jsonResponse({
          status: "success",
          request: { vehicleMaker: "تويوتا", vehicleModel: "كامري", vin: "VIN" },
        });
      }
      if (path === "/api/iam") {
        return jsonResponse({ Code: "OK", Success: true, token: "iam-token" });
      }
      return jsonResponse(GEO_ERROR, { status: 403 });
    },
  });

  const health = await api.health();
  assert.equal(health.ok, true);
  const healthCall = seen.find((item) => item.path === "/api/health");
  assert.equal(healthCall.method, "GET");
  assert.equal(healthCall.headers.get(API_HEADERS.sessionToken), "session-token-1");
  assert.equal(healthCall.headers.get(API_HEADERS.clientUuid), UUID_A);
  assert.equal(healthCall.headers.get(API_HEADERS.csrfToken), "csrf-token-1");

  const chat = await api.chatEnabled();
  assert.equal(chat.isChatEnabled, true);
  const chatCall = seen.find((item) => item.path === "/api/chat/enabled");
  assert.equal(chatCall.method, "POST");
  assert.equal(chatCall.body, undefined);
  assert.equal(chatCall.headers.get("content-type"), "application/json");

  const captcha = await api.captcha();
  assert.equal(captcha.sessionId, "sess-1");

  const vehicle = await api.createVehicleRequest({
    jcaptcha: "1234",
    captchaUuid: "cap-1",
    vicinfomainSessionId: "sess-1",
    sequenceNumber: "1234567890",
  });
  assert.equal(vehicle.status, "success");
  const vehicleCall = seen.find((item) => item.path === "/api/vicinfomain/createRequest");
  assert.equal(vehicleCall.method, "POST");
  assert.equal(JSON.parse(String(vehicleCall.body)).sequenceNumber, "1234567890");

  const iam = await api.iam({
    envelope: { Action: "SubmitLogin", Parameters: { username: "demo", password: "pw" } },
    allowLive: false,
  });
  assert.equal(iam.Code, "OK");
  const iamCall = seen.find((item) => item.path === "/api/iam");
  assert.equal(iamCall.method, "POST");
  assert.ok(iamCall.headers.get(API_HEADERS.labSessionId));
  assert.equal(iamCall.headers.get(API_HEADERS.clientUuid), UUID_A);
  assert.equal(iamCall.headers.get(API_HEADERS.csrfToken), "csrf-token-1");
  assert.equal(iamCall.headers.get(API_HEADERS.recaptchaToken), "stub-recaptcha");
});

test("client validates request/response contracts before and after fetch", async () => {
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    fetchImpl: async () => jsonResponse({ status: "success" }),
  });
  await assert.rejects(
    () =>
      api.createVehicleRequest({
        jcaptcha: "",
        captchaUuid: "cap",
        vicinfomainSessionId: "sess",
        sequenceNumber: "123456",
      }),
    (error) => error instanceof ApiContractError,
  );
  await assert.rejects(
    () =>
      api.iam({
        envelope: { Action: "NotAnAction", Parameters: {} },
      }),
    (error) => error instanceof ApiContractError,
  );

  const badResponse = createInsuranceApiClient({
    baseUrl: "http://api.test",
    fetchImpl: async () => jsonResponse({ unexpected: true }),
  });
  await assert.rejects(() => badResponse.health(), (error) => error instanceof ApiContractError);
});

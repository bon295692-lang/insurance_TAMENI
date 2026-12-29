import { test } from "node:test";
import assert from "node:assert/strict";
import { createInsuranceApiClient } from "../src/lib/api/client.ts";
import {
  IamErrorEnvelopeSchema,
  IamResponseSchema,
  UserInitResponseSchema,
  VehicleCreateResponseSchema,
} from "../src/lib/api/contracts.ts";
import { API_HEADERS } from "../src/lib/api/protocol.ts";
import {
  handleBreinit,
  handleCaptchaGet,
  handleChatEnabledPost,
  handleCreateRequestPost,
  handleHealthGet,
  handleIamPost,
  handleUserInitPost,
} from "../src/lib/api/local-routes.ts";

const UUID_A = "11111111-1111-4111-8111-111111111111";
const LAB_SESSION = "lab-session-flow-1";
const BROWSER_INFO = {
  browser: "Chrome",
  browserVersion: "131.0.6778.33",
  os: "Android",
  device: "Desktop",
  userAgent: "backend-flow-test",
  language: "ar-SA",
  languages: ["ar-SA"],
  platform: "Linux x86_64",
  screenWidth: 1280,
  screenHeight: 720,
  timezone: "UTC",
};

function createLocalBridge() {
  const calls = [];
  const cookies = new Map();
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(input, "http://local.test");
    const method = (init.method || "GET").toUpperCase();
    const headers = new Headers(init.headers || {});
    if (cookies.size > 0 && !headers.has("cookie")) {
      headers.set("cookie", [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; "));
    }
    const requestInit = { method, headers };
    if (init.body !== undefined && init.body !== null) requestInit.body = init.body;
    const request = new Request(url, requestInit);
    const record = {
      path: url.pathname,
      method,
      headers,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    };
    calls.push(record);
    let response;
    switch (`${method} ${url.pathname}`) {
      case "GET /breinit":
        response = handleBreinit();
        break;
      case "POST /api/user/init":
        response = await handleUserInitPost(request);
        break;
      case "GET /api/health":
        response = handleHealthGet();
        break;
      case "POST /api/chat/enabled":
        response = handleChatEnabledPost();
        break;
      case "GET /api/vicinfomain/captcha":
        response = handleCaptchaGet();
        break;
      case "POST /api/vicinfomain/createRequest":
        response = await handleCreateRequestPost(request);
        break;
      case "POST /api/iam":
        response = await handleIamPost(request);
        break;
      default:
        throw new Error(`Unhandled local bridge route: ${method} ${url.pathname}`);
    }
    for (const cookie of response.headers.getSetCookie?.() ?? []) {
      const [pair] = cookie.split(";");
      const index = pair.indexOf("=");
      if (index > 0) cookies.set(pair.slice(0, index), pair.slice(index + 1));
    }
    return response;
  };
  return { fetchImpl, calls, cookies };
}

test("local backend bridge runs initialization -> session -> vehicle -> IAM actions end-to-end", async () => {
  const bridge = createLocalBridge();
  let storedSessionToken = null;
  const recaptchaActions = [];
  const api = createInsuranceApiClient({
    baseUrl: "http://local.test",
    fetchImpl: bridge.fetchImpl,
    getSessionToken: () => storedSessionToken,
    setSessionToken: (value) => {
      storedSessionToken = value;
    },
    getUuid: () => UUID_A,
    getCsrfToken: () => "csrf-local-1",
    getRecaptchaToken: async (action) => {
      recaptchaActions.push(action);
      return `recaptcha-${action}`;
    },
    sleepImpl: () => {},
  });

  // 1. Initialization handshake.
  assert.equal(await api.breinit(), true);
  const initResponse = await api.initUser({ uuid: UUID_A, browserInfo: BROWSER_INFO });
  assert.equal(UserInitResponseSchema.safeParse(initResponse).success, true);
  assert.equal(initResponse.userInfo.uuid, UUID_A);
  assert.ok(storedSessionToken);
  assert.equal(initResponse.userInfo.browserInfo?.timezone, "UTC");

  // 2. Session-scoped reads.
  const health = await api.health();
  assert.equal(health.ok, true);
  assert.equal(health.allowIam, false);
  const chat = await api.chatEnabled();
  assert.equal(chat.isChatEnabled, true);
  const captcha = await api.captcha();
  assert.match(captcha.imageDataUrl ?? "", /^data:image\/svg\+xml;base64,/);
  assert.ok(captcha.sessionId);
  assert.ok(captcha.captchaUuid);

  // 3. Vehicle data creation with invalid-captcha and success boundaries.
  const invalidCaptcha = await api.createVehicleRequest({
    jcaptcha: "9999",
    captchaUuid: captcha.captchaUuid,
    vicinfomainSessionId: captcha.sessionId,
    sequenceNumber: "1234567890",
  });
  assert.equal(invalidCaptcha.status, "invalid_captcha");
  assert.equal(invalidCaptcha.errorCode, "invalid.recaptcha");

  const vehicle = await api.createVehicleRequest({
    jcaptcha: captcha.hint || "1234",
    captchaUuid: captcha.captchaUuid,
    vicinfomainSessionId: captcha.sessionId,
    sequenceNumber: "1234-56_78",
  });
  assert.equal(VehicleCreateResponseSchema.safeParse(vehicle).success, true);
  assert.equal(vehicle.status, "success");
  assert.ok(vehicle.request?.vehicleMaker);
  assert.ok(vehicle.request?.vehicleModel);
  assert.match(String(vehicle.request?.vin), /^JTDBR32E/);

  // 4. Full IAM action sequence.
  const login = await api.iam({
    envelope: { Action: "SubmitLogin", Parameters: { username: "demo", password: "secret" } },
    allowLive: false,
    labSessionId: LAB_SESSION,
    uuid: UUID_A,
  });
  assert.equal(IamResponseSchema.safeParse(login).success, true);
  assert.equal(login.Code, "OK");
  assert.equal(login.Success, true);
  assert.equal(login.data?.activationInfo?.data?.step, "Otp");
  const iamToken = login.token || login.data?.token;
  assert.ok(iamToken);

  const badOtp = await api.iam({
    envelope: { Action: "SubmitOtp", Parameters: { otp: "0000", token: iamToken } },
    allowLive: false,
    labSessionId: LAB_SESSION,
    uuid: UUID_A,
  });
  assert.equal(IamErrorEnvelopeSchema.safeParse(badOtp).success, true);
  assert.equal(badOtp.Code, "F025");
  assert.equal(badOtp.Success, false);

  const otp = await api.iam({
    envelope: { Action: "SubmitOtp", Parameters: { otp: "1234", token: iamToken } },
    allowLive: false,
    labSessionId: LAB_SESSION,
    uuid: UUID_A,
  });
  assert.equal(otp.Success, true);
  assert.equal(otp.data?.activationInfo?.data?.step, "Done");

  const pin = await api.iam({
    envelope: { Action: "SubmitPinActivation", Parameters: { pin: "1234", token: iamToken } },
    allowLive: false,
    labSessionId: LAB_SESSION,
    uuid: UUID_A,
  });
  assert.equal(pin.Success, true);

  const face = await api.iam({
    envelope: { Action: "SubmitFaceActivation", Parameters: { face: "sandbox-face", token: iamToken } },
    allowLive: false,
    labSessionId: LAB_SESSION,
    uuid: UUID_A,
  });
  assert.equal(face.Success, true);

  const spRequests = await api.iam({
    envelope: { Action: "GetSpRequests", Parameters: { token: iamToken } },
    allowLive: false,
    labSessionId: LAB_SESSION,
    uuid: UUID_A,
  });
  assert.equal(IamResponseSchema.safeParse(spRequests).success, true);
  assert.equal(spRequests.data?.spRequests?.length, 1);
  const spTransId = spRequests.data?.spRequests?.[0]?.transId;
  assert.match(String(spTransId), /^SP-/);

  const accept = await api.iam({
    envelope: {
      Action: "AcceptSpRequest",
      Parameters: { token: iamToken, transId: spTransId, step: "Done" },
    },
    allowLive: false,
    labSessionId: LAB_SESSION,
    uuid: UUID_A,
  });
  assert.equal(accept.Success, true);
  assert.equal(accept.data?.verification?.status, "verified");

  // 5. Verify wire-level expectations across the bridge.
  assert.deepEqual(recaptchaActions, ["api_init", "iam_request", "iam_request", "iam_request", "iam_request", "iam_request", "iam_request", "iam_request"]);
  const initCall = bridge.calls.find((call) => call.method === "POST" && call.path === "/api/user/init");
  assert.equal(initCall.body.uuid, UUID_A);
  assert.equal(initCall.body.browserInfo.timezone, "UTC");
  assert.equal(initCall.headers.get(API_HEADERS.recaptchaToken), "recaptcha-api_init");

  const postInitCalls = bridge.calls.filter(
    (call) => call.path !== "/breinit" && call.path !== "/api/user/init",
  );
  assert.ok(postInitCalls.length >= 12);
  for (const call of postInitCalls) {
    assert.equal(call.headers.get(API_HEADERS.sessionToken), storedSessionToken, `${call.path} session token`);
  }
  const iamCalls = bridge.calls.filter((call) => call.path === "/api/iam");
  assert.equal(iamCalls.length, 7);
  for (const call of iamCalls) {
    assert.equal(call.method, "POST");
    assert.equal(call.headers.get(API_HEADERS.recaptchaToken), "recaptcha-iam_request");
    assert.equal(call.headers.get(API_HEADERS.clientUuid), UUID_A);
    assert.equal(call.headers.get(API_HEADERS.csrfToken), "csrf-local-1");
    assert.equal(call.headers.get(API_HEADERS.labSessionId), LAB_SESSION);
    assert.equal(call.body.labSessionId, LAB_SESSION);
  }
  assert.ok(bridge.cookies.has("salama_user_uuid"));
  assert.ok(bridge.cookies.has("salama_user_first_visit"));
});

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  IAM_ACTION_PARAMETER_SCHEMAS,
  IAM_ACTIONS,
  IamActionSchema,
  IamErrorEnvelopeSchema,
  IamRequestSchema,
  IamResponseSchema,
  IamSubmitLoginParametersSchema,
  IamSubmitOtpParametersSchema,
  IamSubmitPinActivationParametersSchema,
  IamSubmitFaceActivationParametersSchema,
  IamGetSpRequestsParametersSchema,
  IamAcceptSpRequestParametersSchema,
  ApiErrorBodySchema,
} from "../src/lib/api/contracts.ts";
import { handleIamGet, handleIamPost } from "../src/lib/api/local-routes.ts";
import { ApiContractError, createInsuranceApiClient } from "../src/lib/api/client.ts";
import { API_HEADERS } from "../src/lib/api/protocol.ts";

const UUID_A = "11111111-1111-4111-8111-111111111111";

const VALID_PARAMETERS = {
  SubmitLogin: { username: "demo", password: "secret" },
  SubmitOtp: { otp: 1234 },
  SubmitPinActivation: { pin: "1234" },
  SubmitFaceActivation: { face: "sandbox-face" },
  GetSpRequests: { token: "tok", appVersion: "1.0.0", teamId: "team-1", id: "id-1", deviceInfo: {} },
  AcceptSpRequest: { token: "tok", transId: "tr-1", id: "id-1", step: "Done", deviceInfo: {}, value: { ok: true } },
};

function jsonRequest(body) {
  return new Request("http://localhost/api/iam", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function envelopeBody(Action, Parameters, extra = {}) {
  return { envelope: { Action, Parameters }, allowLive: false, ...extra };
}

async function callHandler(Action, Parameters, extra = {}) {
  const response = await handleIamPost(jsonRequest(envelopeBody(Action, Parameters, extra)));
  const payload = await response.json();
  return { response, payload };
}

function jsonResponse(body, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

async function assertClientIam(action, parameters) {
  const requests = [];
  const recaptchaActions = [];
  const api = createInsuranceApiClient({
    baseUrl: "http://api.test",
    getSessionToken: () => "session-token-1",
    getUuid: () => UUID_A,
    getCsrfToken: () => "csrf-token-1",
    getRecaptchaToken: async (requestedAction) => {
      recaptchaActions.push(requestedAction);
      return "recaptcha-token-1";
    },
    fetchImpl: async (url, init) => {
      requests.push({ url, init, body: JSON.parse(String(init?.body)) });
      return jsonResponse({ Code: "OK", Success: true, token: "tok-1", data: { Code: "OK" } });
    },
  });
  const response = await api.iam({
    envelope: { Action: action, Parameters: parameters },
    allowLive: false,
    labSessionId: "lab-session-fixed",
    uuid: UUID_A,
  });
  assert.equal(response.Code, "OK");
  assert.equal(requests.length, 1);
  const request = requests[0];
  assert.equal(request.url, "http://api.test/api/iam");
  assert.equal(request.init.method, "POST");
  assert.equal(request.init.credentials, "include");
  assert.equal(request.body.envelope.Action, action);
  assert.deepEqual(request.body.envelope.Parameters, parameters);
  assert.equal(request.body.labSessionId, "lab-session-fixed");
  assert.equal(request.body.allowLive, false);
  const headers = new Headers(request.init.headers);
  assert.equal(headers.get("content-type"), "application/json");
  assert.equal(headers.get(API_HEADERS.sessionToken), "session-token-1");
  assert.equal(headers.get(API_HEADERS.clientUuid), UUID_A);
  assert.equal(headers.get(API_HEADERS.csrfToken), "csrf-token-1");
  assert.equal(headers.get(API_HEADERS.recaptchaToken), "recaptcha-token-1");
  assert.equal(headers.get(API_HEADERS.labSessionId), "lab-session-fixed");
  assert.deepEqual(recaptchaActions, ["iam_request"]);
}

function assertFailureEnvelope(payload, { code, step, remainingRetries, retryAction }) {
  const parsed = IamErrorEnvelopeSchema.parse(payload);
  assert.equal(parsed.Code, code);
  assert.equal(parsed.Success, false);
  assert.ok(parsed.error.length > 0);
  assert.equal(parsed.data.Code, code);
  assert.equal(parsed.data.token, null);
  assert.equal(parsed.data.activationInfo?.data?.step, step);
  assert.equal(parsed.data.activationInfo?.action, retryAction);
  assert.equal(parsed.data.activationInfo?.data?.remainingRetries, remainingRetries);
  assert.equal(parsed.data.requestInfo?.action, "Fail");
  assert.equal(parsed.data.requestInfo?.data?.step, step);
  assert.ok(parsed.data.requestInfo?.data?.metaData?.message);
}

test("IAM action map covers all six audited actions with independent parameter schemas", () => {
  assert.deepEqual([...IAM_ACTIONS].sort(), [
    "AcceptSpRequest",
    "GetSpRequests",
    "SubmitFaceActivation",
    "SubmitLogin",
    "SubmitOtp",
    "SubmitPinActivation",
  ]);
  assert.equal(Object.keys(IAM_ACTION_PARAMETER_SCHEMAS).length, IAM_ACTIONS.length);
  for (const action of IAM_ACTIONS) {
    assert.equal(IamActionSchema.safeParse(action).success, true);
    assert.ok(IAM_ACTION_PARAMETER_SCHEMAS[action]);
    assert.equal(
      IAM_ACTION_PARAMETER_SCHEMAS[action].safeParse(VALID_PARAMETERS[action]).success,
      true,
      `valid parameters must parse for ${action}`,
    );
    assert.equal(
      IamRequestSchema.safeParse(envelopeBody(action, VALID_PARAMETERS[action])).success,
      true,
      `envelope must parse for ${action}`,
    );
  }
  assert.equal(IamActionSchema.safeParse("submitlogin").success, false);
  assert.equal(IamActionSchema.safeParse("").success, false);
  assert.equal(IamActionSchema.safeParse("DeleteEverything").success, false);
});

test("IAM SubmitLogin contract covers schema boundaries, success, and invalid credential envelopes", async () => {
  assert.equal(IamSubmitLoginParametersSchema.parse({ username: "  demo  ", password: "pw" }).username, "demo");
  assert.equal(IamSubmitLoginParametersSchema.safeParse({ username: "   ", password: "pw" }).success, false);
  assert.equal(IamSubmitLoginParametersSchema.safeParse({ username: "demo", password: "" }).success, false);
  assert.equal(IamSubmitLoginParametersSchema.safeParse({ username: "demo" }).success, false);
  assert.equal(IamSubmitLoginParametersSchema.safeParse({}).success, false);
  assert.equal(IamSubmitLoginParametersSchema.safeParse({ username: "demo", password: "pw", extra: true }).success, true);

  const success = await callHandler("SubmitLogin", { username: " demo ", password: "secret" });
  assert.equal(success.response.status, 200);
  const parsed = IamResponseSchema.parse(success.payload);
  assert.equal(parsed.Code, "OK");
  assert.equal(parsed.Success, true);
  assert.equal(parsed.data?.activationInfo?.action, "Next");
  assert.equal(parsed.data?.activationInfo?.data?.step, "Otp");
  assert.equal(parsed.data?.activationInfo?.data?.remainingRetries, 3);
  assert.ok(parsed.token);
  assert.ok(parsed.transId);
  assert.ok(parsed.id);

  for (const parameters of [
    {},
    { username: "", password: "pw" },
    { username: "   ", password: "pw" },
    { username: "demo", password: "" },
    { username: "fail", password: "secret" },
    { username: "demo", password: "0000" },
  ]) {
    const { response, payload } = await callHandler("SubmitLogin", parameters);
    assert.equal(response.status, 200);
    assertFailureEnvelope(payload, {
      code: "400-B003",
      step: "Login",
      remainingRetries: null,
      retryAction: "Fail",
    });
  }
  await assertClientIam("SubmitLogin", { username: "demo", password: "secret" });
});

test("IAM SubmitOtp contract covers 4/5/6 digit boundaries, numeric input, and F025 envelopes", async () => {
  assert.equal(IamSubmitOtpParametersSchema.safeParse({ otp: 1234 }).success, true);
  assert.equal(IamSubmitOtpParametersSchema.safeParse({ otp: "123456" }).success, true);
  assert.equal(IamSubmitOtpParametersSchema.safeParse({ otp: "12345" }).success, true);
  assert.equal(IamSubmitOtpParametersSchema.safeParse({ otp: null }).success, false);
  assert.equal(IamSubmitOtpParametersSchema.safeParse({ otp: {} }).success, false);
  assert.equal(IamSubmitOtpParametersSchema.safeParse({}).success, false);

  for (const otp of ["1234", "12345", "123456", 1234]) {
    const { response, payload } = await callHandler("SubmitOtp", { otp, token: "tok", transId: "tr-1" });
    assert.equal(response.status, 200);
    const parsed = IamResponseSchema.parse(payload);
    assert.equal(parsed.Code, "OK");
    assert.equal(parsed.Success, true);
    assert.equal(parsed.data?.activationInfo?.data?.step, "Done");
    assert.equal(parsed.data?.verification?.status, "verified");
  }

  for (const otp of [undefined, "", "123", "1234567", "12a4", "0000", "000000", 0, null]) {
    const { response, payload } = await callHandler("SubmitOtp", otp === undefined ? {} : { otp });
    assert.equal(response.status, 200);
    assertFailureEnvelope(payload, {
      code: "F025",
      step: "Otp",
      remainingRetries: 2,
      retryAction: "Retry",
    });
  }
  await assertClientIam("SubmitOtp", { otp: "1234", token: "tok" });
});

test("IAM SubmitPinActivation contract covers PIN boundaries and 400-B055 envelopes", async () => {
  assert.equal(IamSubmitPinActivationParametersSchema.safeParse({ pin: "1234" }).success, true);
  assert.equal(IamSubmitPinActivationParametersSchema.safeParse({ pin: "" }).success, false);
  assert.equal(IamSubmitPinActivationParametersSchema.safeParse({ pin: 1234 }).success, false);
  assert.equal(IamSubmitPinActivationParametersSchema.safeParse({}).success, false);
  assert.equal(IamSubmitPinActivationParametersSchema.safeParse({ pin: "1234", extra: "ok" }).success, true);

  for (const pin of ["1234", "9876", " 1234 ", 1234]) {
    const { response, payload } = await callHandler("SubmitPinActivation", { pin, token: "tok", id: "id-1" });
    assert.equal(response.status, 200);
    const parsed = IamResponseSchema.parse(payload);
    assert.equal(parsed.Code, "OK");
    assert.equal(parsed.data?.activationInfo?.data?.step, "Done");
    assert.equal(parsed.data?.verification?.status, "verified");
  }

  for (const pin of [undefined, "", "123", "12345", "12a4", "0000", "00 12"]) {
    const { response, payload } = await callHandler("SubmitPinActivation", pin === undefined ? {} : { pin });
    assert.equal(response.status, 200);
    assertFailureEnvelope(payload, {
      code: "400-B055",
      step: "Pin",
      remainingRetries: 2,
      retryAction: "Fail",
    });
  }
  await assertClientIam("SubmitPinActivation", { pin: "1234" });
});

test("IAM SubmitFaceActivation contract covers optional/nullable face and local sandbox compatibility", async () => {
  assert.equal(IamSubmitFaceActivationParametersSchema.safeParse({ face: "sandbox-face" }).success, true);
  assert.equal(IamSubmitFaceActivationParametersSchema.safeParse({ face: null }).success, true);
  assert.equal(IamSubmitFaceActivationParametersSchema.safeParse({ faceImageB64: "abc" }).success, true);
  assert.equal(IamSubmitFaceActivationParametersSchema.safeParse({}).success, true);
  assert.equal(IamSubmitFaceActivationParametersSchema.safeParse({ face: 123 }).success, false);
  assert.equal(IamSubmitFaceActivationParametersSchema.safeParse({ face: {} }).success, false);

  for (const parameters of [
    { face: "sandbox-face", token: "tok", id: "id-1" },
    { face: null, byPassStep: "face", token: "tok" },
    { faceImageB64: "sandbox-face", token: "tok" },
    {},
  ]) {
    const { response, payload } = await callHandler("SubmitFaceActivation", parameters);
    assert.equal(response.status, 200);
    const parsed = IamResponseSchema.parse(payload);
    assert.equal(parsed.Code, "OK");
    assert.equal(parsed.Success, true);
    assert.equal(parsed.data?.activationInfo?.data?.step, "Done");
    assert.equal(parsed.data?.verification?.status, "verified");
  }
  await assertClientIam("SubmitFaceActivation", { face: "sandbox-face" });
});

test("IAM GetSpRequests contract covers schema boundaries and SP request envelope", async () => {
  assert.equal(IamGetSpRequestsParametersSchema.safeParse({}).success, true);
  assert.equal(
    IamGetSpRequestsParametersSchema.safeParse({ token: "tok", deviceInfo: { os: "Android" } }).success,
    true,
  );
  assert.equal(IamGetSpRequestsParametersSchema.safeParse({ deviceInfo: "not-object" }).success, false);
  assert.equal(IamGetSpRequestsParametersSchema.safeParse({ id: { bad: true } }).success, false);

  for (const parameters of [{}, { token: "tok", appVersion: "1", teamId: "t", id: "id-1", deviceInfo: {} }]) {
    const { response, payload } = await callHandler("GetSpRequests", parameters);
    assert.equal(response.status, 200);
    const parsed = IamResponseSchema.parse(payload);
    assert.equal(parsed.Code, "OK");
    assert.equal(Array.isArray(parsed.data?.spRequests), true);
    assert.equal(parsed.data?.spRequests?.length, 1);
    const item = parsed.data?.spRequests?.[0];
    assert.match(String(item?.transId), /^SP-/);
    assert.equal(item?.requestInfo?.action, "Next");
    assert.equal(item?.requestInfo?.data?.step, "Notice");
    assert.equal(item?.requestInfo?.data?.metaData?.entity, "Nafath");
  }
  await assertClientIam("GetSpRequests", { token: "tok" });
});

test("IAM AcceptSpRequest contract covers schema boundaries and completion envelope", async () => {
  assert.equal(IamAcceptSpRequestParametersSchema.safeParse({}).success, true);
  assert.equal(
    IamAcceptSpRequestParametersSchema.safeParse({
      token: "tok",
      transId: "tr-1",
      id: "id-1",
      step: "Done",
      deviceInfo: {},
      value: { accepted: true },
    }).success,
    true,
  );
  assert.equal(IamAcceptSpRequestParametersSchema.safeParse({ deviceInfo: [] }).success, false);
  assert.equal(IamAcceptSpRequestParametersSchema.safeParse({ step: 3 }).success, false);

  for (const parameters of [
    {},
    { token: "tok", transId: "tr-1", id: "id-1", step: "Done", deviceInfo: {}, value: { accepted: true } },
  ]) {
    const { response, payload } = await callHandler("AcceptSpRequest", parameters);
    assert.equal(response.status, 200);
    const parsed = IamResponseSchema.parse(payload);
    assert.equal(parsed.Code, "OK");
    assert.equal(parsed.Success, true);
    assert.equal(parsed.data?.activationInfo?.data?.step, "Done");
    assert.equal(parsed.data?.verification?.status, "verified");
  }
  await assertClientIam("AcceptSpRequest", { transId: "tr-1" });
});

test("IAM GET info lists all supported actions and omits no action contract", async () => {
  const response = handleIamGet();
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.deepEqual([...payload.supportedActions].sort(), [...IAM_ACTIONS].sort());
});

test("IAM HTTP error envelopes cover malformed JSON, null/scalar/array bodies, missing envelope, and invalid actions", async () => {
  const malformed = await handleIamPost(jsonRequest("not-json"));
  assert.equal(malformed.status, 400);
  const malformedPayload = await malformed.json();
  assert.equal(ApiErrorBodySchema.safeParse(malformedPayload).success, true);
  assert.equal(malformedPayload.error, "طلب غير صالح");

  for (const rawBody of [null, [], "string", 42, true]) {
    const response = await handleIamPost(jsonRequest(JSON.stringify(rawBody)));
    assert.equal(response.status, 400);
    const payload = await response.json();
    assert.equal(ApiErrorBodySchema.safeParse(payload).success, true);
    assert.equal(payload.error, "الغلاف (envelope) مطلوب");
  }

  const missingEnvelope = await handleIamPost(jsonRequest({ allowLive: false }));
  assert.equal(missingEnvelope.status, 400);
  const missingPayload = await missingEnvelope.json();
  assert.equal(missingPayload.error, "الغلاف (envelope) مطلوب");

  const nullEnvelope = await handleIamPost(jsonRequest({ envelope: null }));
  assert.equal(nullEnvelope.status, 400);
  assert.equal((await nullEnvelope.json()).error, "الغلاف (envelope) مطلوب");

  for (const body of [
    { envelope: [] },
    { envelope: { Action: "DeleteEverything", Parameters: {} } },
    { envelope: { Action: "submitlogin", Parameters: {} } },
    { envelope: { Action: "SubmitLogin", Parameters: "not-object" } },
    { envelope: { Action: "SubmitLogin", Parameters: [] } },
    { envelope: { Action: "SubmitLogin", Parameters: null } },
  ]) {
    const response = await handleIamPost(jsonRequest(body));
    assert.equal(response.status, 400);
    const payload = await response.json();
    assert.equal(ApiErrorBodySchema.safeParse(payload).success, true);
    assert.equal(payload.error, "طلب IAM غير صالح");
    assert.ok(payload.details);
  }

  // Missing Parameters is defaulted to {} by the contract and accepted.
  const defaultParams = await handleIamPost(jsonRequest({ envelope: { Action: "GetSpRequests" } }));
  assert.equal(defaultParams.status, 200);
  assert.equal(IamResponseSchema.safeParse(await defaultParams.json()).success, true);
});

test("IAM client validates action/request contract before fetch and rejects invalid server responses", async () => {
  let fetchCalls = 0;
  const client = createInsuranceApiClient({
    baseUrl: "http://api.test",
    fetchImpl: async () => {
      fetchCalls += 1;
      return jsonResponse({ Code: "OK", Success: true });
    },
  });
  for (const input of [
    { envelope: { Action: "UnknownAction", Parameters: {} } },
    { envelope: { Action: "SubmitLogin", Parameters: null } },
    { allowLive: false },
    {},
  ]) {
    await assert.rejects(() => client.iam(input), (error) => error instanceof ApiContractError);
  }
  assert.equal(fetchCalls, 0);

  const badResponse = createInsuranceApiClient({
    baseUrl: "http://api.test",
    fetchImpl: async () => jsonResponse({ Code: 123, Success: "yes" }),
  });
  await assert.rejects(
    () =>
      badResponse.iam({
        envelope: { Action: "GetSpRequests", Parameters: {} },
      }),
    (error) => error instanceof ApiContractError && error.path === "/api/iam",
  );
});

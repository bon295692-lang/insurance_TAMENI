import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ApiErrorBodySchema,
  CorsNotAllowedErrorSchema,
  GeoNotAllowedErrorSchema,
  VehicleCreateResponseSchema,
  isCorsNotAllowedError,
  isGeoNotAllowedError,
} from "../src/lib/api/contracts.ts";
import {
  handleCreateRequestPost,
  handleUserInitPost,
} from "../src/lib/api/local-routes.ts";
import {
  ApiContractError,
  ApiHttpError,
  createInsuranceApiClient,
} from "../src/lib/api/client.ts";

const UUID_A = "11111111-1111-4111-8111-111111111111";
const BROWSER_INFO = {
  browser: "Chrome",
  browserVersion: "131",
  os: "Android",
  device: "Desktop",
  userAgent: "audit-contract-test",
  language: "ar-SA",
  languages: ["ar-SA"],
  platform: "Linux",
  screenWidth: 1280,
  screenHeight: 720,
  timezone: "UTC",
};

function requestJson(path, body) {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function responseJson(body, { status = 200, headers = {} } = {}) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

test("edge geo/cors error envelopes cover both geo codes, optional fields, and invalid shapes", () => {
  for (const errorCode of ["geo_not_allowed", "country_not_allowed"]) {
    const parsed = GeoNotAllowedErrorSchema.parse({
      error: errorCode,
      message: "Region blocked",
      countryCode: "SG",
      traceId: "trace-1",
    });
    assert.equal(parsed.error, errorCode);
    assert.equal(parsed.countryCode, "SG");
    assert.equal(parsed.traceId, "trace-1");
    assert.equal(isGeoNotAllowedError(parsed), true);
  }
  assert.equal(
    GeoNotAllowedErrorSchema.safeParse({ error: "geo_not_allowed", message: "msg", country: "SG" }).success,
    true,
  );
  for (const invalid of [
    null,
    [],
    "geo_not_allowed",
    {},
    { error: "geo_not_allowed" },
    { error: "geo_not_allowed", message: "" },
    { error: "GEO_NOT_ALLOWED", message: "msg" },
    { error: "cors_not_allowed", message: "msg" },
    { error: 123, message: "msg" },
  ]) {
    assert.equal(GeoNotAllowedErrorSchema.safeParse(invalid).success, false);
    assert.equal(isGeoNotAllowedError(invalid), false);
  }

  const cors = CorsNotAllowedErrorSchema.parse({
    error: "cors_not_allowed",
    message: "Origin not in CORS_ALLOWED_ORIGINS",
    origin: "https://evil.example",
  });
  assert.equal(cors.origin, "https://evil.example");
  assert.equal(isCorsNotAllowedError(cors), true);
  for (const invalid of [
    null,
    {},
    { error: "cors_not_allowed" },
    { error: "cors_not_allowed", message: "" },
    { error: "geo_not_allowed", message: "msg" },
    { error: "cors_not_allowed", message: 7 },
  ]) {
    assert.equal(CorsNotAllowedErrorSchema.safeParse(invalid).success, false);
    assert.equal(isCorsNotAllowedError(invalid), false);
  }
});

test("generic API error body schema requires a non-empty error code and allows details", () => {
  assert.equal(ApiErrorBodySchema.safeParse({ error: "invalid_request" }).success, true);
  assert.equal(
    ApiErrorBodySchema.safeParse({ error: "invalid_request", message: "bad", details: { fieldErrors: {} } }).success,
    true,
  );
  for (const invalid of [null, [], "error", {}, { error: "" }, { error: "   " }, { error: 400 }]) {
    assert.equal(ApiErrorBodySchema.safeParse(invalid).success, false);
  }
});

test("POST /api/user/init error envelopes cover malformed, scalar, missing, and boundary payloads", async () => {
  const malformed = await handleUserInitPost(requestJson("/api/user/init", "{broken"));
  assert.equal(malformed.status, 400);
  const malformedPayload = await malformed.json();
  assert.equal(malformedPayload.error, "invalid_request");
  assert.equal(malformedPayload.message, "Request body must be valid JSON");
  assert.equal(ApiErrorBodySchema.safeParse(malformedPayload).success, true);

  for (const rawBody of [null, [], "string", 42, true]) {
    const response = await handleUserInitPost(requestJson("/api/user/init", JSON.stringify(rawBody)));
    assert.equal(response.status, 400);
    const payload = await response.json();
    assert.equal(payload.error, "invalid_request");
    assert.ok(payload.details);
    assert.equal(ApiErrorBodySchema.safeParse(payload).success, true);
  }

  for (const body of [
    {},
    { uuid: "" },
    { uuid: "   " },
    { uuid: UUID_A, browserInfo: { ...BROWSER_INFO, screenWidth: -1 } },
    { uuid: UUID_A, browserInfo: { ...BROWSER_INFO, screenWidth: 1.5 } },
    { uuid: UUID_A, browserInfo: { ...BROWSER_INFO, screenHeight: -1 } },
    { uuid: UUID_A, browserInfo: { ...BROWSER_INFO, browser: "" } },
    { uuid: UUID_A, browserInfo: { ...BROWSER_INFO, languages: "ar" } },
    { uuid: UUID_A, browserInfo: BROWSER_INFO, extra: true },
  ]) {
    const response = await handleUserInitPost(requestJson("/api/user/init", body));
    assert.equal(response.status, 400, JSON.stringify(body));
    const payload = await response.json();
    assert.equal(payload.error, "invalid_request");
    assert.equal(payload.message, "Invalid user init payload");
    assert.ok(payload.details);
    assert.equal(ApiErrorBodySchema.safeParse(payload).success, true);
  }

  // Boundary zeros are valid non-negative screen dimensions.
  const boundary = await handleUserInitPost(
    requestJson("/api/user/init", {
      uuid: UUID_A,
      browserInfo: { ...BROWSER_INFO, screenWidth: 0, screenHeight: 0, languages: [] },
    }),
  );
  assert.equal(boundary.status, 200);
  assert.equal((await boundary.json()).userInfo.browserInfo.screenWidth, 0);
});

test("POST /api/vicinfomain/createRequest covers malformed/scalar and incomplete error envelopes", async () => {
  const malformed = await handleCreateRequestPost(requestJson("/api/vicinfomain/createRequest", "{broken"));
  assert.equal(malformed.status, 400);
  const malformedPayload = await malformed.json();
  assert.equal(malformedPayload.status, "failed");
  assert.equal(malformedPayload.errorCode, "invalid.request");
  assert.equal(VehicleCreateResponseSchema.safeParse(malformedPayload).success, true);

  for (const rawBody of [null, [], "string", 42, true]) {
    const response = await handleCreateRequestPost(
      requestJson("/api/vicinfomain/createRequest", JSON.stringify(rawBody)),
    );
    assert.equal(response.status, 400);
    const payload = await response.json();
    assert.equal(payload.status, "failed");
    assert.equal(payload.errorCode, "invalid.request");
    assert.equal(VehicleCreateResponseSchema.safeParse(payload).success, true);
  }

  const base = {
    jcaptcha: "1234",
    captchaUuid: "cap-1",
    vicinfomainSessionId: "sess-1",
    sequenceNumber: "123456",
  };
  for (const body of [
    {},
    { jcaptcha: "1234" },
    { ...base, captchaUuid: "" },
    { ...base, vicinfomainSessionId: "  " },
    { ...base, sequenceNumber: "" },
    { ...base, jcaptcha: "   " },
  ]) {
    const response = await handleCreateRequestPost(requestJson("/api/vicinfomain/createRequest", body));
    assert.equal(response.status, 200, JSON.stringify(body));
    const payload = await response.json();
    assert.equal(payload.status, "failed");
    assert.equal(payload.errorCode, "invalid.data");
    assert.equal(VehicleCreateResponseSchema.safeParse(payload).success, true);
  }
});

test("POST /api/vicinfomain/createRequest covers captcha, sequence boundaries, and not-found envelopes", async () => {
  const base = {
    jcaptcha: "1234",
    captchaUuid: "cap-1",
    vicinfomainSessionId: "sess-1",
    sequenceNumber: "123456",
  };
  const badCaptcha = await (
    await handleCreateRequestPost(
      requestJson("/api/vicinfomain/createRequest", { ...base, jcaptcha: "9999" }),
    )
  ).json();
  assert.equal(badCaptcha.status, "invalid_captcha");
  assert.equal(badCaptcha.errorCode, "invalid.recaptcha");
  assert.ok(badCaptcha.message);
  assert.equal(VehicleCreateResponseSchema.parse(badCaptcha).status, "invalid_captcha");

  for (const sequenceNumber of ["12345", "abcdef", "12ab34"]) {
    const payload = await (
      await handleCreateRequestPost(
        requestJson("/api/vicinfomain/createRequest", { ...base, sequenceNumber }),
      )
    ).json();
    assert.equal(payload.status, "failed", sequenceNumber);
    assert.equal(payload.errorCode, "invalid.sequence.number", sequenceNumber);
    assert.equal(VehicleCreateResponseSchema.safeParse(payload).success, true);
  }

  const normalizedEmpty = await (
    await handleCreateRequestPost(
      requestJson("/api/vicinfomain/createRequest", { ...base, sequenceNumber: "----" }),
    )
  ).json();
  assert.equal(normalizedEmpty.status, "failed");
  assert.equal(normalizedEmpty.errorCode, "invalid.data");

  for (const sequenceNumber of [
    "123456",
    "123-45_6",
    "123 456 7890",
    "000001",
  ]) {
    const payload = await (
      await handleCreateRequestPost(
        requestJson("/api/vicinfomain/createRequest", { ...base, sequenceNumber }),
      )
    ).json();
    assert.equal(payload.status, "success", sequenceNumber);
    assert.match(payload.request.vin, /^JTDBR32E/);
    assert.ok(payload.request.vehicleMaker);
    assert.ok(payload.request.vehicleModel);
    assert.equal(payload.raw.provider, "vicinfomain-sandbox");
    assert.equal(VehicleCreateResponseSchema.safeParse(payload).success, true);
  }
  const formatted = await (
    await handleCreateRequestPost(
      requestJson("/api/vicinfomain/createRequest", { ...base, sequenceNumber: "123-45_6" }),
    )
  ).json();
  assert.equal(formatted.raw.sequenceNumber, "123456");

  for (const sequenceNumber of ["000000", "0000000000", "000-000-0000"]) {
    const payload = await (
      await handleCreateRequestPost(
        requestJson("/api/vicinfomain/createRequest", { ...base, sequenceNumber }),
      )
    ).json();
    assert.equal(payload.status, "vehicle_not_found", sequenceNumber);
    assert.equal(payload.errorCode, "vehicle.info.does.not.exist");
    assert.ok(payload.message);
    assert.equal(VehicleCreateResponseSchema.safeParse(payload).success, true);
  }
});

test("client ApiHttpError parses JSON, plain-text, empty, and malformed error bodies", async () => {
  const cases = [
    {
      response: responseJson(
        { error: "geo_not_allowed", message: "Region blocked", country: "SG" },
        { status: 403 },
      ),
      status: 403,
      code: "geo_not_allowed",
      message: "Region blocked",
      body: { error: "geo_not_allowed", message: "Region blocked", country: "SG" },
    },
    {
      response: responseJson({ error: "invalid_request" }, { status: 400 }),
      status: 400,
      code: "invalid_request",
      message: "HTTP 400",
      body: { error: "invalid_request" },
    },
    {
      response: new Response("Service unavailable", { status: 503 }),
      status: 503,
      code: null,
      message: "Service unavailable",
      body: "Service unavailable",
    },
    {
      response: new Response("", { status: 502 }),
      status: 502,
      code: null,
      message: "HTTP 502",
      body: null,
    },
    {
      response: responseJson("{bad", { status: 400 }),
      status: 400,
      code: null,
      message: "{bad",
      body: "{bad",
    },
  ];
  for (const item of cases) {
    const api = createInsuranceApiClient({
      baseUrl: "http://api.test",
      fetchImpl: async () => item.response,
    });
    await assert.rejects(
      () => api.health(),
      (error) => {
        assert.ok(error instanceof ApiHttpError);
        assert.equal(error.status, item.status);
        assert.equal(error.code, item.code);
        assert.equal(error.message, item.message);
        assert.deepEqual(error.body, item.body);
        return true;
      },
    );
  }
});

test("client rejects invalid success JSON/schema without retrying and with ApiContractError paths", async () => {
  let healthCalls = 0;
  const badJson = createInsuranceApiClient({
    baseUrl: "http://api.test",
    fetchImpl: async () => {
      healthCalls += 1;
      return responseJson("not-json");
    },
  });
  await assert.rejects(
    () => badJson.health(),
    (error) => {
      assert.ok(error instanceof ApiContractError);
      assert.equal(error.path, "/api/health");
      assert.match(JSON.stringify(error.issues), /Response is not valid JSON/);
      return true;
    },
  );
  assert.equal(healthCalls, 1);

  const emptyBody = createInsuranceApiClient({
    baseUrl: "http://api.test",
    fetchImpl: async () => new Response("", { status: 200 }),
  });
  await assert.rejects(() => emptyBody.health(), (error) => error instanceof ApiContractError);

  const mismatch = createInsuranceApiClient({
    baseUrl: "http://api.test",
    fetchImpl: async () => responseJson({ status: "ok" }),
  });
  await assert.rejects(
    () => mismatch.health(),
    (error) => {
      assert.ok(error instanceof ApiContractError);
      assert.equal(error.path, "/api/health");
      assert.ok(error.issues);
      return true;
    },
  );

  const badVehicle = createInsuranceApiClient({
    baseUrl: "http://api.test",
    fetchImpl: async () => responseJson({ status: "not-a-status" }),
  });
  await assert.rejects(
    () =>
      badVehicle.createVehicleRequest({
        jcaptcha: "1234",
        captchaUuid: "cap-1",
        vicinfomainSessionId: "sess-1",
        sequenceNumber: "123456",
      }),
    (error) => error instanceof ApiContractError && error.path === "/api/vicinfomain/createRequest",
  );
});

test("client initUser contract errors are not retried (invalid JSON or response schema)", async () => {
  for (const invalidResponse of [
    responseJson("not-json"),
    responseJson({ userInfo: null }),
    responseJson({ userInfo: { uuid: "" } }),
  ]) {
    let attempts = 0;
    const sleeps = [];
    const client = createInsuranceApiClient({
      baseUrl: "http://api.test",
      initAttempts: 4,
      sleepImpl: (ms) => {
        sleeps.push(ms);
      },
      fetchImpl: async () => {
        attempts += 1;
        return invalidResponse;
      },
    });
    await assert.rejects(
      () => client.initUser({ uuid: UUID_A, browserInfo: BROWSER_INFO }),
      (error) => {
        assert.ok(error instanceof ApiContractError);
        assert.equal(error.path, "/api/user/init");
        return true;
      },
    );
    assert.equal(attempts, 1);
    assert.deepEqual(sleeps, []);
  }
});

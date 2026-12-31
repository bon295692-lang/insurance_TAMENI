import { API_ENDPOINTS } from "./protocol.ts";

/**
 * Machine-readable link between backend audit confidence and actual local
 * implementation/test coverage.
 *
 * Confidence vocabulary matches the audit report:
 * - confirmed: directly observed live/current-bundle wire behavior.
 * - inferred: reconstructed from prior decompiled client parser/contracts.
 * - unverified: not observed from an authorized live/test response.
 */
export const ENDPOINT_CONFIDENCE_VALUES = ["confirmed", "inferred", "unverified"] as const;
export type EndpointConfidence = (typeof ENDPOINT_CONFIDENCE_VALUES)[number];

export interface EndpointIntegrationEntry {
  key: keyof typeof API_ENDPOINTS;
  method: string;
  path: string;
  /** Overall audit-report classification for the wire contract. */
  auditConfidence: EndpointConfidence;
  requestConfidence: EndpointConfidence;
  responseConfidence: EndpointConfidence;
  /** Live/test-environment success responses remain unobserved. */
  liveResponseConfidence: EndpointConfidence;
  confidenceDetail: string;
  implementation: readonly string[];
  tests: readonly string[];
}

export const ENDPOINT_INTEGRATION_MATRIX: readonly EndpointIntegrationEntry[] = [
  {
    key: "breinit",
    method: "GET",
    path: API_ENDPOINTS.breinit,
    auditConfidence: "confirmed",
    requestConfidence: "confirmed",
    responseConfidence: "inferred",
    liveResponseConfidence: "unverified",
    confidenceDetail:
      "Method, 4-attempt retry timing, CORS/geo 403 envelopes observed live/current bundle; 2xx success body is inferred from client parser and local sandbox, not live-confirmed.",
    implementation: [
      "apps/client/src/lib/api/protocol.ts",
      "apps/client/src/lib/api/client.ts",
      "apps/client/src/lib/api/local-routes.ts",
    ],
    tests: ["apps/client/tests/api-contracts.test.mjs", "apps/client/tests/api-resilience.test.mjs"],
  },
  {
    key: "userInit",
    method: "POST",
    path: API_ENDPOINTS.userInit,
    auditConfidence: "confirmed",
    requestConfidence: "confirmed",
    responseConfidence: "inferred",
    liveResponseConfidence: "unverified",
    confidenceDetail:
      "Method and {uuid,browserInfo} request captured from current bundle with local abort; response schema/session header behavior inferred from client parser/audit; no live 2xx observed.",
    implementation: [
      "apps/client/src/lib/api/contracts.ts",
      "apps/client/src/lib/api/client.ts",
      "apps/client/src/lib/api/local-routes.ts",
      "apps/client/src/app/api/user/init/route.ts",
    ],
    tests: [
      "apps/client/tests/api-contracts.test.mjs",
      "apps/client/tests/api-resilience.test.mjs",
      "apps/client/tests/backend-flow.test.mjs",
    ],
  },
  {
    key: "health",
    method: "GET",
    path: API_ENDPOINTS.health,
    auditConfidence: "inferred",
    requestConfidence: "inferred",
    responseConfidence: "inferred",
    liveResponseConfidence: "unverified",
    confidenceDetail:
      "Medium-high confidence from prior decompiled client; local handler adds ok/allowIam fields; live response unverified due geo restriction.",
    implementation: [
      "apps/client/src/lib/api/contracts.ts",
      "apps/client/src/lib/api/client.ts",
      "apps/client/src/lib/api/local-routes.ts",
      "apps/client/src/app/api/health/route.ts",
    ],
    tests: ["apps/client/tests/api-contracts.test.mjs", "apps/client/tests/backend-flow.test.mjs"],
  },
  {
    key: "chatEnabled",
    method: "POST",
    path: API_ENDPOINTS.chatEnabled,
    auditConfidence: "inferred",
    requestConfidence: "inferred",
    responseConfidence: "inferred",
    liveResponseConfidence: "unverified",
    confidenceDetail:
      "Medium-high confidence from prior decompiled client (older snapshot); current bundle runtime capture not confirmed; local handler supports GET/POST compatibility.",
    implementation: [
      "apps/client/src/lib/api/contracts.ts",
      "apps/client/src/lib/api/client.ts",
      "apps/client/src/lib/api/local-routes.ts",
      "apps/client/src/app/api/chat/enabled/route.ts",
    ],
    tests: ["apps/client/tests/api-contracts.test.mjs", "apps/client/tests/backend-flow.test.mjs"],
  },
  {
    key: "captcha",
    method: "GET",
    path: API_ENDPOINTS.captcha,
    auditConfidence: "inferred",
    requestConfidence: "inferred",
    responseConfidence: "inferred",
    liveResponseConfidence: "unverified",
    confidenceDetail:
      "Medium confidence from prior decompiled client only; local handler emits deterministic sandbox captcha and requires image field in response contract.",
    implementation: [
      "apps/client/src/lib/api/contracts.ts",
      "apps/client/src/lib/api/client.ts",
      "apps/client/src/lib/api/local-routes.ts",
      "apps/client/src/app/api/vicinfomain/captcha/route.ts",
    ],
    tests: ["apps/client/tests/api-contracts.test.mjs", "apps/client/tests/backend-flow.test.mjs"],
  },
  {
    key: "vehicleCreateRequest",
    method: "POST",
    path: API_ENDPOINTS.vehicleCreateRequest,
    auditConfidence: "inferred",
    requestConfidence: "inferred",
    responseConfidence: "inferred",
    liveResponseConfidence: "unverified",
    confidenceDetail:
      "Medium confidence from prior decompiled client; local handler implements success/invalid_captcha/vehicle_not_found/failed status envelopes and sequence validation.",
    implementation: [
      "apps/client/src/lib/api/contracts.ts",
      "apps/client/src/lib/api/client.ts",
      "apps/client/src/lib/api/local-routes.ts",
      "apps/client/src/app/api/vicinfomain/createRequest/route.ts",
    ],
    tests: [
      "apps/client/tests/api-contracts.test.mjs",
      "apps/client/tests/api-error-envelopes.test.mjs",
      "apps/client/tests/backend-flow.test.mjs",
    ],
  },
  {
    key: "iam",
    method: "POST",
    path: API_ENDPOINTS.iam,
    auditConfidence: "inferred",
    requestConfidence: "inferred",
    responseConfidence: "inferred",
    liveResponseConfidence: "unverified",
    confidenceDetail:
      "Medium confidence from prior decompiled client; six audited actions and business-error envelopes implemented in local sandbox with no live upstream gateway call.",
    implementation: [
      "apps/client/src/lib/api/contracts.ts",
      "apps/client/src/lib/api/client.ts",
      "apps/client/src/lib/api/local-routes.ts",
      "apps/client/src/app/api/iam/route.ts",
    ],
    tests: [
      "apps/client/tests/iam-actions.test.mjs",
      "apps/client/tests/api-error-envelopes.test.mjs",
      "apps/client/tests/backend-flow.test.mjs",
    ],
  },
  {
    key: "socketIo",
    method: "GET/POST (WebSocket/Polling)",
    path: API_ENDPOINTS.socketIo,
    auditConfidence: "inferred",
    requestConfidence: "inferred",
    responseConfidence: "inferred",
    liveResponseConfidence: "unverified",
    confidenceDetail:
      "Socket.IO v4 event contracts from the decompiled reference; the customer app connects with socket.io-client through the first-party `/socket.io/` proxy, with reconnection, room broadcasts and connection state recovery.",
    implementation: [
      "apps/client/src/lib/api/contracts.ts",
      "apps/client/src/lib/socket.ts",
    ],
    tests: ["apps/client/tests/api-contracts.test.mjs"],
  },
];

export function getEndpointIntegrationEntry(
  key: keyof typeof API_ENDPOINTS,
): EndpointIntegrationEntry | undefined {
  return ENDPOINT_INTEGRATION_MATRIX.find((entry) => entry.key === key);
}

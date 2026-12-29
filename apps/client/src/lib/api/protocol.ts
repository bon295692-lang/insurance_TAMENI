/**
 * Audited protocol constants for the Taameeni reference API layer.
 *
 * Source of truth: docs/audit/backend-reverse-engineering-audit.md and
 * reference/tamencar-vipsa2/audit/backend/endpoints_inventory.json.
 * These constants capture observable contracts only; internal backend
 * implementation details are intentionally not represented here.
 */

export const API_HEADERS = {
  sessionToken: "X-Api-Session-Token",
  recaptchaToken: "X-Recaptcha-Token",
  csrfToken: "X-CSRF-Token",
  clientUuid: "X-Client-Uuid",
  labSessionId: "X-Lab-Session-Id",
} as const;

export const API_STORAGE_KEYS = {
  sessionToken: "salama_api_session_token",
  clientUuid: "salama_client_uuid",
  userUuid: "salama_user_uuid",
  iamSession: "nafath-iam-session-v1",
} as const;

export const API_ERROR_CODES = {
  geoNotAllowed: "geo_not_allowed",
  countryNotAllowed: "country_not_allowed",
  corsNotAllowed: "cors_not_allowed",
  recaptchaRequired: "recaptcha_required",
  recaptchaMisconfigured: "recaptcha_misconfigured",
} as const;

export const GEO_NOT_ALLOWED_MESSAGE =
  "This service is only available from allowed regions.";
export const CORS_NOT_ALLOWED_MESSAGE = "Origin not in CORS_ALLOWED_ORIGINS";

/** Retry schedule observed in the reference client for GET /breinit. */
export const BREINIT_RETRY_DELAYS_MS = [0, 400, 900, 1500] as const;

/** Retry schedule observed in the reference client for POST /api/user/init. */
export const USER_INIT_RETRY_DELAYS_MS = [0, 400, 800, 1200] as const;

export const API_ENDPOINTS = {
  breinit: "/breinit",
  userInit: "/api/user/init",
  health: "/api/health",
  chatEnabled: "/api/chat/enabled",
  captcha: "/api/vicinfomain/captcha",
  vehicleCreateRequest: "/api/vicinfomain/createRequest",
  iam: "/api/iam",
  socketIo: "/socket.io/",
} as const;

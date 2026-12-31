import { z } from "zod";
import { API_ERROR_CODES } from "./protocol.ts";

/**
 * Zod contracts derived from the backend audit.
 *
 * Coverage/confidence:
 * - /breinit and POST /api/user/init request shapes were captured from the
 *   current reference bundle (with non-GET requests intercepted locally).
 * - Remaining endpoint schemas encode the public client's parser contract from
 *   the prior decompiled client snapshot; they are client-visible contracts,
 *   not proof of internal server structure.
 */

export const IsoTimestampSchema = z.string().min(1);
export const UuidStringSchema = z.string().uuid();
export const NonEmptyIdSchema = z.string().trim().min(1);

export const ApiErrorBodySchema = z
  .object({
    error: z.string().trim().min(1),
    message: z.string().trim().min(1).optional(),
    country: z.string().optional(),
    countryCode: z.string().optional(),
  })
  .passthrough();

export const GeoNotAllowedErrorSchema = z
  .object({
    error: z.enum([API_ERROR_CODES.geoNotAllowed, API_ERROR_CODES.countryNotAllowed]),
    message: z.string().trim().min(1),
    country: z.string().optional(),
    countryCode: z.string().optional(),
  })
  .passthrough();

export const CorsNotAllowedErrorSchema = z
  .object({
    error: z.literal(API_ERROR_CODES.corsNotAllowed),
    message: z.string().trim().min(1),
  })
  .passthrough();

export function isGeoNotAllowedError(value: unknown): boolean {
  return GeoNotAllowedErrorSchema.safeParse(value).success;
}

export function isCorsNotAllowedError(value: unknown): boolean {
  return CorsNotAllowedErrorSchema.safeParse(value).success;
}

/** GET /breinit: current client accepts literal true or an object with ok:true. */
export const BreinitSuccessSchema = z.union([
  z.literal(true),
  z.object({ ok: z.literal(true) }).passthrough(),
]);

export const BrowserInfoSchema = z.object({
  browser: z.string().min(1),
  browserVersion: z.string(),
  os: z.string().min(1),
  device: z.string().min(1),
  userAgent: z.string(),
  language: z.string().min(1),
  languages: z.array(z.string()).readonly(),
  platform: z.string(),
  screenWidth: z.number().int().nonnegative(),
  screenHeight: z.number().int().nonnegative(),
  timezone: z.string().min(1),
});

export const UserInitRequestSchema = z
  .object({
    uuid: NonEmptyIdSchema,
    browserInfo: BrowserInfoSchema,
  })
  .strict();

/**
 * Local sandbox compatibility shape: older local smoke scripts call
 * POST /api/user/init with only { uuid }. New reference-compatible clients
 * must still send the full audited UserInitRequestSchema.
 */
export const LegacyLocalUserInitRequestSchema = z
  .object({
    uuid: NonEmptyIdSchema,
    browserInfo: BrowserInfoSchema.optional(),
  })
  .strict();

export const UserInfoSchema = z
  .object({
    uuid: NonEmptyIdSchema,
    visitTime: IsoTimestampSchema,
    ip: z.string(),
    country: z.string(),
    countryCode: z.string(),
    city: z.string().optional(),
    region: z.string().optional(),
    isChatEnabled: z.boolean().optional(),
    blocked: z.boolean().optional(),
    isBlocked: z.boolean().optional(),
    blockedMessage: z.string().nullable().optional(),
    blockedReason: z.string().nullable().optional(),
    browserInfo: BrowserInfoSchema.optional(),
  })
  .passthrough();

export const ChatFlagValueSchema = z.union([
  z.boolean(),
  z.literal(1),
  z.literal("1"),
]);

export function normalizeChatFlag(value: unknown): boolean {
  return value === true || value === 1 || value === "1";
}

export const UserInitResponseSchema = z
  .object({
    ok: z.boolean().optional(),
    userInfo: UserInfoSchema,
    isChatEnabled: ChatFlagValueSchema.optional(),
    blockedCardPrefixes: z.array(z.string()).optional(),
    message: z.string().optional(),
    error: z.string().optional(),
    countryCode: z.string().optional(),
    session: z
      .object({
        uuid: z.string(),
        csrfToken: z.string(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const HealthResponseSchema = z
  .object({
    ok: z.boolean(),
    allowIam: z.boolean().optional(),
    status: z.string().optional(),
    service: z.string().optional(),
    iam: z.unknown().optional(),
    timestamp: z.string().optional(),
  })
  .passthrough();

export const ChatEnabledResponseSchema = z
  .object({
    isChatEnabled: ChatFlagValueSchema,
    enabled: z.boolean().optional(),
  })
  .passthrough();

export const CaptchaResponseSchema = z
  .object({
    sessionId: z.string().min(1),
    captchaUuid: z.string().min(1),
    imageB64: z.string().optional(),
    imageDataUrl: z.string().optional(),
    vicinfomainSessionId: z.string().optional(),
    hint: z.string().optional(),
    ok: z.boolean().optional(),
  })
  .passthrough()
  .refine((value) => Boolean(value.imageB64?.trim() || value.imageDataUrl?.trim()), {
    message: "captcha image is required",
  });

export const VehicleCreateRequestSchema = z
  .object({
    jcaptcha: z.string().trim().min(1),
    captchaUuid: z.string().trim().min(1),
    vicinfomainSessionId: z.string().trim().min(1),
    sequenceNumber: z.string().trim().min(1),
    /** Local sandbox compatibility extension; ignored by the reference contract. */
    ownerName: z.string().optional(),
  })
  .passthrough();

export function normalizeSequenceNumber(value: string): string {
  return value.replace(/[\s\-_]/g, "").trim();
}

export const VehicleRequestInfoSchema = z
  .object({
    vehicleMaker: z.string().optional(),
    vehicleModel: z.string().optional(),
    modelYear: z.union([z.string(), z.number()]).optional(),
    vin: z.string().optional(),
    customId: z.string().optional(),
    makerLogo: z.unknown().optional(),
    plateInfo: z.record(z.unknown()).nullable().optional(),
  })
  .passthrough();

export const VehicleCreateStatusSchema = z.enum([
  "success",
  "invalid_captcha",
  "vehicle_not_found",
  "failed",
]);

const VehicleCreateResponseObjectSchema = z
  .object({
    status: VehicleCreateStatusSchema,
    errorCode: z.string().optional(),
    message: z.string().optional(),
    messageT: z.string().optional(),
    request: VehicleRequestInfoSchema.optional(),
    /** Local sandbox compatibility fields used by DetailsStartForm. */
    vehicle: z.record(z.unknown()).optional(),
    raw: z.unknown().optional(),
    ok: z.boolean().optional(),
  })
  .passthrough();

/**
 * Reference responses may be a single object or an array whose first item is
 * the vehicle envelope. Older error envelopes may omit `status` and only carry
 * the audited error message code, so infer the status before validating.
 */
export const VehicleCreateResponseSchema = z.preprocess((value) => {
  let candidate = value;
  if (Array.isArray(candidate)) candidate = candidate.length > 0 ? candidate[0] : undefined;
  if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
    const record = candidate as Record<string, unknown>;
    if (typeof record.status !== "string") {
      const message =
        typeof record.message === "string"
          ? record.message
          : typeof record.messageT === "string"
            ? record.messageT
            : "";
      const errorCode = typeof record.errorCode === "string" ? record.errorCode : "";
      const inferred: Record<string, unknown> = { ...record };
      if (message === "invalid.recaptcha" || errorCode === "invalid.recaptcha") {
        inferred.status = "invalid_captcha";
        inferred.errorCode = "invalid.recaptcha";
      } else if (message === "vehicle.info.does.not.exist" || errorCode === "vehicle.info.does.not.exist") {
        inferred.status = "vehicle_not_found";
        inferred.errorCode = "vehicle.info.does.not.exist";
      } else if (record.request && typeof record.request === "object") {
        inferred.status = "success";
      } else if (record.vehicle && typeof record.vehicle === "object") {
        inferred.status = "success";
      } else {
        // Reference hV(): any other 2xx envelope becomes a failed lookup
        // carrying the provider message code (or "unknown").
        inferred.status = "failed";
        inferred.errorCode = message || errorCode || "unknown";
      }
      candidate = inferred;
    }
  }
  return candidate;
}, VehicleCreateResponseObjectSchema);

export const IAM_ACTIONS = [
  "SubmitLogin",
  "SubmitOtp",
  "SubmitPinActivation",
  "SubmitFaceActivation",
  "GetSpRequests",
  "AcceptSpRequest",
] as const;

export const IamActionSchema = z.enum(IAM_ACTIONS);

export const IamEnvelopeSchema = z
  .object({
    Action: IamActionSchema,
    Parameters: z.record(z.unknown()).default({}),
  })
  .passthrough();

export const IamRequestSchema = z
  .object({
    envelope: IamEnvelopeSchema,
    allowLive: z.boolean().optional(),
    labSessionId: z.string().nullable().optional(),
    uuid: z.string().nullable().optional(),
    csrfToken: z.string().nullable().optional(),
  })
  .passthrough();

export const IamSubmitLoginParametersSchema = z
  .object({
    username: z.string().trim().min(1),
    password: z.string().min(1),
    appVersion: z.string().optional(),
    teamId: z.string().optional(),
    deviceInfo: z.record(z.unknown()).optional(),
  })
  .passthrough();

export const IamSubmitOtpParametersSchema = z
  .object({
    token: z.string().optional(),
    transId: z.string().optional(),
    id: z.union([z.string(), z.number()]).optional(),
    byPassStep: z.string().nullable().optional(),
    otp: z.union([z.number(), z.string()]),
  })
  .passthrough();

export const IamSubmitPinActivationParametersSchema = z
  .object({
    token: z.string().optional(),
    transId: z.string().optional(),
    id: z.union([z.string(), z.number()]).optional(),
    pin: z.string().min(1),
    pushNotifToken: z.string().optional(),
  })
  .passthrough();

export const IamSubmitFaceActivationParametersSchema = z
  .object({
    token: z.string().optional(),
    transId: z.string().optional(),
    id: z.union([z.string(), z.number()]).optional(),
    face: z.string().nullable().optional(),
    byPassStep: z.string().nullable().optional(),
    /** Local sandbox compatibility extension; reference contract uses face. */
    faceImageB64: z.string().optional(),
  })
  .passthrough();

export const IamGetSpRequestsParametersSchema = z
  .object({
    token: z.string().optional(),
    appVersion: z.string().optional(),
    teamId: z.string().optional(),
    id: z.union([z.string(), z.number()]).optional(),
    deviceInfo: z.record(z.unknown()).optional(),
  })
  .passthrough();

export const IamAcceptSpRequestParametersSchema = z
  .object({
    token: z.string().optional(),
    transId: z.string().optional(),
    id: z.union([z.string(), z.number()]).optional(),
    step: z.string().optional(),
    deviceInfo: z.record(z.unknown()).optional(),
    value: z.unknown().optional(),
  })
  .passthrough();

/**
 * Action-specific parameter contracts exposed as a single map so tests and
 * callers can verify every audited IAM action independently.
 */
export const IAM_ACTION_PARAMETER_SCHEMAS = {
  SubmitLogin: IamSubmitLoginParametersSchema,
  SubmitOtp: IamSubmitOtpParametersSchema,
  SubmitPinActivation: IamSubmitPinActivationParametersSchema,
  SubmitFaceActivation: IamSubmitFaceActivationParametersSchema,
  GetSpRequests: IamGetSpRequestsParametersSchema,
  AcceptSpRequest: IamAcceptSpRequestParametersSchema,
} as const;

export const IamActivationInfoSchema = z
  .object({
    action: z.string().optional(),
    data: z
      .object({
        step: z.string().optional(),
        remainingRetries: z.number().nullable().optional(),
        message: z.string().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const IamRequestInfoSchema = z
  .object({
    action: z.string().optional(),
    data: z
      .object({
        step: z.string().optional(),
        metaData: z
          .object({
            entity: z.string().optional(),
            message: z.string().optional(),
            description: z.string().optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const IamResponseDataSchema = z
  .object({
    Code: z.string().optional(),
    Message: z.string().optional(),
    token: z.string().nullable().optional(),
    transId: z.string().optional(),
    id: z.union([z.string(), z.number()]).optional(),
    activationInfo: IamActivationInfoSchema.optional(),
    requestInfo: IamRequestInfoSchema.optional(),
    spRequests: z.array(z.unknown()).optional(),
    verification: z.unknown().optional(),
  })
  .passthrough();

export const IamResponseSchema = z
  .object({
    Code: z.string().optional(),
    Success: z.boolean().optional(),
    token: z.string().nullable().optional(),
    transId: z.string().optional(),
    id: z.union([z.string(), z.number()]).optional(),
    error: z.string().optional(),
    data: IamResponseDataSchema.optional(),
  })
  .passthrough();

/** Business-error envelope returned by local/audited IAM failures. */
export const IamErrorEnvelopeSchema = z
  .object({
    Code: z.string().min(1),
    Success: z.literal(false),
    error: z.string().min(1),
    token: z.null().optional(),
    data: z
      .object({
        Code: z.string().min(1).optional(),
        Message: z.string().min(1).optional(),
        token: z.null().optional(),
        activationInfo: z
          .object({
            action: z.string().optional(),
            data: z
              .object({
                step: z.string().min(1).optional(),
                remainingRetries: z.number().int().nullable().optional(),
                message: z.string().optional(),
              })
              .passthrough()
              .optional(),
          })
          .passthrough()
          .optional(),
        requestInfo: IamRequestInfoSchema.optional(),
      })
      .passthrough(),
  })
  .passthrough();

export const SocketCsrfTokenEventSchema = z
  .object({ token: z.string().min(1) })
  .passthrough();

export const SocketUserJoinPayloadSchema = z
  .object({
    userId: z.string().min(1),
    userName: z.string(),
    userType: z.literal("client"),
    userInfo: z.unknown().optional(),
  })
  .passthrough();

export const SocketUserBlockedEventSchema = z
  .object({
    message: z.string().optional(),
    countryCode: z.string().optional(),
    device: z.string().optional(),
  })
  .passthrough();

export const SocketPublicSettingsSchema = z
  .object({
    bankTransferDetails: z.unknown().optional(),
    formBlocklistEnabled: z.boolean().optional(),
  })
  .passthrough();

export type ApiErrorBody = z.infer<typeof ApiErrorBodySchema>;
export type GeoNotAllowedError = z.infer<typeof GeoNotAllowedErrorSchema>;
export type CorsNotAllowedError = z.infer<typeof CorsNotAllowedErrorSchema>;
export type BreinitSuccess = z.infer<typeof BreinitSuccessSchema>;
export type BrowserInfoContract = z.infer<typeof BrowserInfoSchema>;
export type UserInitRequest = z.infer<typeof UserInitRequestSchema>;
export type UserInfoContract = z.infer<typeof UserInfoSchema>;
export type UserInitResponse = z.infer<typeof UserInitResponseSchema>;
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type ChatEnabledResponse = z.infer<typeof ChatEnabledResponseSchema>;
export type CaptchaResponse = z.infer<typeof CaptchaResponseSchema>;
export type VehicleCreateRequest = z.infer<typeof VehicleCreateRequestSchema>;
export type VehicleRequestInfo = z.infer<typeof VehicleRequestInfoSchema>;
export type VehicleCreateResponse = z.infer<typeof VehicleCreateResponseSchema>;
export type IamAction = z.infer<typeof IamActionSchema>;
export type IamEnvelope = z.infer<typeof IamEnvelopeSchema>;
export type IamRequest = z.infer<typeof IamRequestSchema>;
export type IamResponse = z.infer<typeof IamResponseSchema>;
export type IamErrorEnvelope = z.infer<typeof IamErrorEnvelopeSchema>;
export type SocketCsrfTokenEvent = z.infer<typeof SocketCsrfTokenEventSchema>;
export type SocketUserJoinPayload = z.infer<typeof SocketUserJoinPayloadSchema>;
export type SocketUserBlockedEvent = z.infer<typeof SocketUserBlockedEventSchema>;
export type SocketPublicSettings = z.infer<typeof SocketPublicSettingsSchema>;

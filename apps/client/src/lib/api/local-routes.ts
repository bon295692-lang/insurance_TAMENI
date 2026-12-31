import { randomUUID } from "node:crypto";
import { API_HEADERS } from "./protocol.ts";
import {
  IamRequestSchema,
  LegacyLocalUserInitRequestSchema,
  VehicleCreateRequestSchema,
  normalizeSequenceNumber,
  type BrowserInfoContract,
} from "./contracts.ts";

/**
 * Web-standard implementations behind the local Next.js route handlers.
 *
 * Next route files are thin adapters around these handlers. Keeping the logic
 * in standard Request/Response functions lets contract tests exercise the same
 * code without booting Next or touching the network.
 */

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function jsonResponse(body: unknown, status = 200): Response {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  return new Response(JSON.stringify(body), { status, headers });
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      const value = rest.join("=");
      try {
        return value ? decodeURIComponent(value) : null;
      } catch {
        return value || null;
      }
    }
  }
  return null;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

function cookieHeader(
  name: string,
  value: string,
  maxAge = COOKIE_MAX_AGE,
): string {
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
}

let productionCaptchaCode: string | null = null;

function demoCaptchaCode(): string {
  if (process.env.DEMO_CAPTCHA_CODE) return process.env.DEMO_CAPTCHA_CODE;
  if (!isProduction()) return "1234";
  if (!productionCaptchaCode) {
    productionCaptchaCode = String(1000 + Math.floor(Math.random() * 9000));
  }
  return productionCaptchaCode;
}

function isLocalRequest(request: Request): boolean {
  try {
    const hostname = new URL(request.url).hostname;
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || hostname === "::1";
  } catch {
    return false;
  }
}

async function verifyRecaptcha(request: Request): Promise<Response | null> {
  const secret = process.env.RECAPTCHA_SECRET_KEY?.trim();
  if (!secret) return null;
  const token = request.headers.get(API_HEADERS.recaptchaToken)?.trim();
  if (!token) {
    return jsonResponse({ error: "recaptcha_required", message: "captcha required" }, 403);
  }
  let response: Response;
  try {
    response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }).toString(),
    });
  } catch {
    return jsonResponse(
      { error: "recaptcha_misconfigured", message: "captcha verification unavailable" },
      403,
    );
  }
  let data: { success?: boolean; "error-codes"?: string[] } = {};
  try {
    data = (await response.json()) as typeof data;
  } catch {
    /* Treat non-JSON Google responses as verification failure. */
  }
  if (!response.ok || !data.success) {
    const codes = data["error-codes"] ?? [];
    if (codes.includes("invalid-input-secret") || codes.includes("missing-input-secret")) {
      return jsonResponse({ error: "recaptcha_misconfigured", message: "captcha misconfigured" }, 403);
    }
    return jsonResponse({ error: "recaptcha_required", message: "captcha required" }, 403);
  }
  return null;
}

export function handleBreinit(): Response {
  return jsonResponse({ ok: true, service: "taameeni-client", at: new Date().toISOString() });
}

function fallbackBrowserInfo(request: Request): BrowserInfoContract {
  return {
    browser: "Unknown",
    browserVersion: "",
    os: "Unknown",
    device: "Desktop",
    userAgent: request.headers.get("user-agent") ?? "",
    language: "ar",
    languages: ["ar"],
    platform: "",
    screenWidth: 0,
    screenHeight: 0,
    timezone: "Asia/Riyadh",
  };
}

function buildUser(
  request: Request,
  body: { uuid: string; browserInfo: BrowserInfoContract } | null,
) {
  const existingUuid = readCookie(request, "salama_user_uuid");
  const bodyUuid = body?.uuid?.trim() ? body.uuid.trim() : null;
  const uuid = existingUuid || bodyUuid || randomUUID();

  const existingVisit = readCookie(request, "salama_user_first_visit");
  const visitTime = existingVisit || new Date().toISOString();
  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "127.0.0.1";
  const country = request.headers.get("x-vercel-ip-country") || "SA";
  const city = request.headers.get("x-vercel-ip-city") || "الرياض";
  const region = request.headers.get("x-vercel-ip-country-region") || "الرياض";
  const blocked = process.env.DEMO_BLOCKED === "1";
  const blockedMessage = blocked
    ? process.env.DEMO_BLOCKED_MESSAGE || "تم حظر حسابك من الوصول إلى هذا الموقع"
    : null;
  const isChatEnabled = process.env.DEMO_CHAT_DISABLED !== "1";
  const blockedCardPrefixes = (process.env.DEMO_BLOCKED_PREFIXES || "400000")
    .split(",")
    .map((prefix) => prefix.trim())
    .filter(Boolean);

  const browserInfo = body?.browserInfo ?? fallbackBrowserInfo(request);
  return {
    userInfo: {
      uuid,
      visitTime,
      ip,
      country: country === "SA" ? "Saudi Arabia" : country,
      countryCode: country === "SA" ? "SA" : country,
      city: safeDecode(city),
      region: safeDecode(region),
      blocked,
      isBlocked: blocked,
      isChatEnabled,
      blockedMessage,
      browserInfo: {
        browser: browserInfo.browser ?? "Unknown",
        browserVersion: browserInfo.browserVersion ?? "",
        os: browserInfo.os ?? "Unknown",
        device: browserInfo.device ?? "Desktop",
        userAgent: browserInfo.userAgent ?? request.headers.get("user-agent") ?? "",
        language: browserInfo.language ?? "ar",
        languages: [...(browserInfo.languages ?? ["ar"])],
        platform: browserInfo.platform ?? "",
        screenWidth: browserInfo.screenWidth ?? 0,
        screenHeight: browserInfo.screenHeight ?? 0,
        timezone: browserInfo.timezone ?? "Asia/Riyadh",
      },
    },
    blockedCardPrefixes,
  };
}

function respondUserInit(
  request: Request,
  body: { uuid: string; browserInfo: BrowserInfoContract } | null,
): Response {
  const { userInfo, blockedCardPrefixes } = buildUser(request, body);
  const sessionToken = randomUUID();
  const response = jsonResponse({
    ok: true,
    userInfo,
    isChatEnabled: userInfo.isChatEnabled,
    blockedCardPrefixes,
    session: { uuid: userInfo.uuid, csrfToken: randomUUID() },
  });
  response.headers.set(API_HEADERS.sessionToken, sessionToken);
  response.headers.append("set-cookie", cookieHeader("salama_user_uuid", userInfo.uuid, COOKIE_MAX_AGE));
  response.headers.append(
    "set-cookie",
    cookieHeader("salama_user_first_visit", userInfo.visitTime, COOKIE_MAX_AGE),
  );
  response.headers.append(
    "set-cookie",
    cookieHeader("isChatEnabled", userInfo.isChatEnabled ? "1" : "0", COOKIE_MAX_AGE),
  );
  response.headers.append(
    "set-cookie",
    cookieHeader("blockedCardPrefixes", JSON.stringify(blockedCardPrefixes), COOKIE_MAX_AGE),
  );
  return response;
}

/** Legacy GET compatibility: the audited contract uses POST /api/user/init. */
export function handleUserInitGet(request: Request): Response {
  return respondUserInit(request, null);
}

export async function handleUserInitPost(request: Request): Promise<Response> {
  const captchaRejection = await verifyRecaptcha(request);
  if (captchaRejection) return captchaRejection;
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return jsonResponse({ error: "invalid_request", message: "Request body must be valid JSON" }, 400);
  }
  const parsed = LegacyLocalUserInitRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonResponse(
      {
        error: "invalid_request",
        message: "Invalid user init payload",
        details: parsed.error.flatten(),
      },
      400,
    );
  }
  return respondUserInit(request, {
    uuid: parsed.data.uuid,
    browserInfo: parsed.data.browserInfo ?? fallbackBrowserInfo(request),
  });
}

export function handleHealthGet(): Response {
  return jsonResponse({
    ok: true,
    allowIam: false,
    status: "ok",
    service: "taameeni-client",
    iam: {
      available: true,
      mode: "sandbox",
      provider: "Nafath (simulated)",
    },
    timestamp: new Date().toISOString(),
  });
}

function chatPayload() {
  const enabled = process.env.DEMO_CHAT_DISABLED !== "1";
  return { enabled, isChatEnabled: enabled };
}

export function handleChatEnabledGet(): Response {
  return jsonResponse(chatPayload());
}

export function handleChatEnabledPost(): Response {
  return jsonResponse(chatPayload());
}

function buildCaptchaSvg(code: string): string {
  const noiseLines = Array.from({ length: 7 })
    .map((_, index) => {
      const x1 = 10 + index * 24;
      const y1 = 8 + ((index * 13) % 44);
      const x2 = 180 - index * 10;
      const y2 = 12 + ((index * 17) % 48);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#94a3b8" stroke-width="1" opacity="0.6"/>`;
    })
    .join("");
  const chars = code
    .split("")
    .map(
      (char, index) =>
        `<text x="${34 + index * 34}" y="${40 + (index % 2 === 0 ? -2 : 3)}" font-family="Arial, sans-serif" font-size="30" font-weight="700" fill="#0f172a" transform="rotate(${index % 2 === 0 ? -6 : 6} ${34 + index * 34} 36)">${char}</text>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60" viewBox="0 0 200 60"><rect width="200" height="60" rx="6" fill="#eef2f7"/>${noiseLines}${chars}</svg>`;
}

export function handleCaptchaGet(): Response {
  const sessionId = randomUUID();
  const captchaUuid = randomUUID();
  const code = demoCaptchaCode();
  const svg = buildCaptchaSvg(code);
  const imageB64 = Buffer.from(svg, "utf8").toString("base64");
  return jsonResponse({
    ok: true,
    sessionId,
    vicinfomainSessionId: sessionId,
    captchaUuid,
    imageB64,
    imageDataUrl: `data:image/svg+xml;base64,${imageB64}`,
    ...(isProduction() ? {} : { hint: code }),
  });
}

interface VehiclePayload {
  sequenceNumber: string;
  plateNumber: string;
  make: string;
  model: string;
  year: number;
  vin: string;
  color: string;
  ownerName: string;
  registrationStatus: string;
  registrationExpiry: string;
  insuranceStatus: string;
  customsCardNumber?: string;
  customsCardExpiry?: string;
  source: string;
}

const SAMPLE_MAKES: { make: string; model: string }[] = [
  { make: "تويوتا", model: "كامري" },
  { make: "تويوتا", model: "كورولا" },
  { make: "هيونداي", model: "إلنترا" },
  { make: "هيونداي", model: "سوناتا" },
  { make: "كيا", model: "سيراتو" },
  { make: "نيسان", model: "صني" },
  { make: "فورد", model: "إكسبلورر" },
  { make: "شيفروليه", model: "ماليبو" },
];

function deriveVehicle(sequenceNumber: string, extra: Record<string, unknown>): VehiclePayload {
  let hash = 0;
  for (let i = 0; i < sequenceNumber.length; i += 1) {
    hash = (hash * 31 + sequenceNumber.charCodeAt(i)) % 100000;
  }
  const sample = SAMPLE_MAKES[hash % SAMPLE_MAKES.length] ?? SAMPLE_MAKES[0];
  const year = 2018 + (hash % 7);
  const letters = "ABCDEFGHJKLRSTUVXY";
  const letter1 = letters[hash % letters.length] ?? "A";
  const letter2 = letters[(hash * 7) % letters.length] ?? "B";
  const letter3 = letters[(hash * 13) % letters.length] ?? "C";
  const digits = String(1000 + (hash % 9000));
  const expiry = new Date();
  expiry.setFullYear(expiry.getFullYear() + 1);
  return {
    sequenceNumber,
    plateNumber: `${letter1}${letter2}${letter3} ${digits}`,
    make: sample?.make ?? "تويوتا",
    model: sample?.model ?? "كامري",
    year,
    vin: `JTDBR32E${72000000 + (hash % 999999)}`,
    color: ["أبيض", "فضي", "رمادي", "أسود", "أزرق"][hash % 5] ?? "أبيض",
    ownerName: String(extra.ownerName || "مالك المركبة"),
    registrationStatus: "سارية",
    registrationExpiry: expiry.toISOString().slice(0, 10),
    insuranceStatus: "منتهي",
    customsCardNumber: typeof extra.customsCardNumber === "string" ? extra.customsCardNumber : undefined,
    customsCardExpiry: typeof extra.customsCardExpiry === "string" ? extra.customsCardExpiry : undefined,
    source: "vicinfomain-sandbox",
  };
}

export async function handleCreateRequestPost(request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    const raw: unknown = await request.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return jsonResponse(
        { status: "failed", errorCode: "invalid.request", message: "طلب غير صالح" },
        400,
      );
    }
    body = raw as Record<string, unknown>;
  } catch {
    return jsonResponse({ status: "failed", errorCode: "invalid.request", message: "طلب غير صالح" }, 400);
  }

  const jcaptcha = String(body.jcaptcha ?? "").trim();
  const captchaUuid = String(body.captchaUuid ?? "").trim();
  const sessionId = String(body.vicinfomainSessionId ?? body.sessionId ?? "").trim();
  const sequenceNumber = normalizeSequenceNumber(String(body.sequenceNumber ?? ""));

  const parsed = VehicleCreateRequestSchema.safeParse({
    ...body,
    jcaptcha,
    captchaUuid,
    vicinfomainSessionId: sessionId,
    sequenceNumber,
  });
  if (!parsed.success || !jcaptcha || !captchaUuid || !sessionId) {
    return jsonResponse({
      status: "failed",
      errorCode: "invalid.data",
      message: "بيانات التحقق غير مكتملة",
    });
  }

  const expected = demoCaptchaCode();
  const localBypass = isLocalRequest(request) && jcaptcha === "1234";
  if (jcaptcha !== expected && !localBypass) {
    return jsonResponse({
      status: "invalid_captcha",
      errorCode: "invalid.recaptcha",
      message: "رمز التحقق غير صحيح",
    });
  }

  const digitsOnly = sequenceNumber.replace(/\D/g, "");
  if (!digitsOnly || digitsOnly.length < 6) {
    return jsonResponse({
      status: "failed",
      errorCode: "invalid.sequence.number",
      message: "الرقم التسلسلي غير صالح",
    });
  }

  if (digitsOnly === "0000000000" || digitsOnly === "000000") {
    return jsonResponse({
      status: "vehicle_not_found",
      errorCode: "vehicle.info.does.not.exist",
      message: "لا توجد بيانات للمركبة",
    });
  }

  const vehicle = deriveVehicle(digitsOnly, body);
  return jsonResponse({
    status: "success",
    vehicle,
    request: {
      vehicleMaker: vehicle.make,
      vehicleModel: vehicle.model,
      modelYear: String(vehicle.year),
      vin: vehicle.vin,
      customId: "",
      plateInfo: { plateNumber: vehicle.plateNumber },
    },
    raw: {
      ok: true,
      sequenceNumber: digitsOnly,
      provider: "vicinfomain-sandbox",
    },
  });
}

interface Envelope {
  Action?: string;
  Parameters?: Record<string, unknown>;
}

function iamFail(code: string, message: string, step = "Login", remainingRetries?: number): Response {
  return jsonResponse({
    Code: code,
    Success: false,
    error: message,
    data: {
      Code: code,
      Message: message,
      token: null,
      activationInfo: {
        action: step === "Otp" ? "Retry" : "Fail",
        data: { step, remainingRetries: remainingRetries ?? null },
      },
      requestInfo: {
        action: "Fail",
        data: { step, metaData: { message } },
      },
    },
  });
}

function iamOkFor(step: "Otp" | "Pin" | "Face" | "Done", token: string, id: string): Response {
  const done = step === "Done";
  return jsonResponse({
    Code: "OK",
    Success: true,
    token,
    transId: `NAF-${Date.now()}`,
    id,
    data: {
      Code: "OK",
      token,
      transId: `NAF-${Date.now()}`,
      id,
      activationInfo: {
        action: done ? "Done" : "Next",
        data: { step, remainingRetries: done ? undefined : 3 },
      },
      requestInfo: {
        action: done ? "Success" : "Next",
        data: {
          step: done ? "Done" : step,
          metaData: {
            entity: "Nafath",
            message: done ? "تم التحقق بنجاح" : "يرجى إكمال الخطوة التالية",
            description: done ? "Success" : "Next step required",
          },
        },
      },
      ...(done ? { verification: { status: "verified", completedAt: new Date().toISOString() } } : {}),
    },
  });
}

export function handleIamGet(): Response {
  return jsonResponse({
    ok: true,
    provider: "nafath-sandbox",
    supportedActions: [
      "SubmitLogin",
      "SubmitOtp",
      "SubmitPinActivation",
      "SubmitFaceActivation",
      "GetSpRequests",
      "AcceptSpRequest",
    ],
  });
}

export async function handleIamPost(request: Request): Promise<Response> {
  const captchaRejection = await verifyRecaptcha(request);
  if (captchaRejection) return captchaRejection;
  let body: Record<string, unknown>;
  try {
    const raw: unknown = await request.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return jsonResponse({ error: "الغلاف (envelope) مطلوب" }, 400);
    }
    body = raw as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "طلب غير صالح" }, 400);
  }

  const parsed = IamRequestSchema.safeParse(body);
  if (!parsed.success) {
    if (!body.envelope || typeof body.envelope !== "object") {
      return jsonResponse({ error: "الغلاف (envelope) مطلوب" }, 400);
    }
    return jsonResponse(
      { error: "طلب IAM غير صالح", details: parsed.error.flatten() },
      400,
    );
  }

  const { envelope } = parsed.data;
  const params = (envelope.Parameters ?? {}) as Record<string, unknown>;
  const token = String(params.token || parsed.data.labSessionId || `tok-${randomUUID()}`);
  const id = String(params.id || parsed.data.uuid || randomUUID());

  switch (envelope.Action) {
    case "SubmitLogin": {
      const username = String(params.username ?? "").trim();
      const password = String(params.password ?? "");
      if (!username || !password) {
        return iamFail("400-B003", "يرجى إدخال اسم المستخدم وكلمة المرور", "Login");
      }
      if (username.toLowerCase() === "fail" || password === "0000") {
        return iamFail("400-B003", "اسم المستخدم أو كلمة المرور غير صحيحة", "Login");
      }
      return iamOkFor("Otp", token, id);
    }
    case "SubmitOtp": {
      const otp = String(params.otp ?? "").trim();
      if (!/^\d{4,6}$/.test(otp) || /^0+$/.test(otp)) {
        return iamFail("F025", "رمز التحقق غير صحيح", "Otp", 2);
      }
      return iamOkFor("Done", token, id);
    }
    case "SubmitPinActivation": {
      const pin = String(params.pin ?? "").trim();
      if (!/^\d{4}$/.test(pin) || pin === "0000") {
        return iamFail("400-B055", "الرمز السري غير صحيح", "Pin", 2);
      }
      return iamOkFor("Done", token, id);
    }
    case "SubmitFaceActivation": {
      return iamOkFor("Done", token, id);
    }
    case "GetSpRequests": {
      return jsonResponse({
        Code: "OK",
        data: {
          spRequests: [
            {
              transId: `SP-${Date.now()}`,
              requestInfo: {
                action: "Next",
                data: {
                  step: "Notice",
                  metaData: { entity: "Nafath", message: "طلب مصادقة الدخول والتحقق", description: "قم بتأكيد الطلب من تطبيق نفاذ" },
                },
              },
            },
          ],
        },
      });
    }
    case "AcceptSpRequest": {
      return iamOkFor("Done", token, id);
    }
    default:
      return iamOkFor("Done", token, id);
  }
}

export type LocalApiEnvelope = Envelope;

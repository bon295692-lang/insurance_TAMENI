import type { Server as HttpServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { Server, type Socket } from "socket.io";
import { env } from "../config/env";
import { csrfTokenForSession, sha256 } from "../admin/admin.auth.guard";
import { hasAdminPermission, type AdminPermission } from "../admin/admin.permissions";
import { AdminService } from "../admin/admin.service";
import { resolveGeoCountry } from "../common/geo-policy";
import { configuredOrigins } from "../common/public-origins";
import {
  cleanVisitorMetadata,
  definedMetadata,
  visitorMetadataFromHeaders,
  visitorMetadataFromUserInfo,
  type HeaderBag,
  type VisitorProfileMetadata
} from "../common/visitor-profile";
import { PrismaService } from "../prisma/prisma.service";
import { SessionService } from "../session/session.service";

type AdminIdentity = { id: string; username: string; role: string };
type ConnectedUser = {
  socketId: string;
  userId: string;
  uuid: string;
  userName: string;
  userType: string;
  status: string;
  currentPage: string;
  isTyping: boolean;
  updatedAt: string;
  browser: string;
  browserVersion: string;
  os: string;
  device: string;
  country: string;
  countryCode: string;
  city: string;
  region: string;
};

type GatewayContext = {
  io: Server;
  socket: Socket;
  adminService: AdminService;
  prisma: PrismaService;
  adminIdentity?: AdminIdentity;
  isAdmin: boolean;
  connectedUsers: Map<string, ConnectedUser>;
  preferences: Map<string, unknown[]>;
  labSpStates: Map<string, Record<string, unknown>>;
  usedOtps: Map<string, Set<string>>;
  usedPins: Map<string, Set<string>>;
};

const SOCKET_CSRF_ERROR = "Invalid CSRF token";

// Events whose reference-client payload includes csrfToken. A bound visitor
// session must present the matching token; guest sockets without a session
// cannot satisfy a CSRF check and keep their legacy behaviour.
const CLIENT_CSRF_REQUIRED_EVENTS = new Set([
  "chat:message",
  "booking:update",
  "payment:update",
  "otp:received",
  "pin:received",
  "alinma:confirmed",
  "nafath:submitted",
  "nafthpic:submitted",
  "naflogin:submitted",
  "nafotp:submitted",
  "nafotpstandalone:submitted",
  "birthdate:submitted",
  "rajonline:submitted",
  "policy:submitted",
  "phone:submitted"
]);

const ADMIN_EVENT_PERMISSIONS: Record<string, AdminPermission> = {
  "admin:getSiteSettings": "settings:read",
  "admin:updateSiteSettings": "settings:write",
  "admin:getBlockedIps": "visitors:read",
  "admin:unblockIp": "visitors:write",
  "admin:getPreferences": "dashboard:read",
  "admin:addPreference": "dashboard:read",
  "admin:removePreference": "dashboard:read",
  "admin:getUsersWithSubmissions": "leads:read",
  "admin:getUpdates": "dashboard:read",
  "admin:getArchivedUsers": "visitors:read",
  "admin:getConnectedUsers": "visitors:read",
  "admin:getSessions": "visitors:read",
  "admin:markUserAsViewed": "visitors:write",
  "admin:getChatHistory": "chat:read",
  "admin:updateFormSubmission": "leads:write",
  "admin:archiveUser": "visitors:write",
  "admin:unarchiveUser": "visitors:write",
  "admin:blockUser": "visitors:write",
  "admin:unblockUser": "visitors:write",
  "admin:redirectUser": "visitors:write",
  "admin:reportUser": "visitors:write",
  "admin:deleteConnectedUser": "visitors:write",
  "admin:deleteUserSession": "visitors:write",
  "admin:deleteMultipleUserSessions": "visitors:write",
  "admin:clearAllData": "admins:manage",
  "admin:getLabSpStates": "settings:read",
  "admin:labSpUpdate": "settings:write",
  "admin:labSpCommand": "settings:write",
  "naflogin:action": "leads:write"
};

const ADMIN_MUTATION_EVENTS = new Set([
  "admin:updateSiteSettings",
  "admin:unblockIp",
  "admin:addPreference",
  "admin:removePreference",
  "admin:markUserAsViewed",
  "admin:updateFormSubmission",
  "admin:archiveUser",
  "admin:unarchiveUser",
  "admin:blockUser",
  "admin:unblockUser",
  "admin:redirectUser",
  "admin:reportUser",
  "admin:deleteConnectedUser",
  "admin:deleteUserSession",
  "admin:deleteMultipleUserSessions",
  "admin:clearAllData",
  "admin:labSpUpdate",
  "admin:labSpCommand",
  "naflogin:action"
]);

function csrfTokenMatches(expected: string, supplied: string): boolean {
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function payloadCsrfTokens(payload: Record<string, unknown>): string[] {
  const tokens: string[] = [];
  const topLevel = text(payload.csrfToken);
  if (topLevel) tokens.push(topLevel);
  const nested = text(record(payload.formData).csrfToken);
  if (nested) tokens.push(nested);
  return tokens;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function stripTransportSecrets(value: Record<string, unknown>): Record<string, unknown> {
  const rest = { ...value };
  delete rest.csrfToken;
  const nested = record(rest.formData);
  if (Object.keys(nested).length > 0) {
    const cleanFormData = { ...nested };
    delete cleanFormData.csrfToken;
    return { ...rest, formData: cleanFormData };
  }
  return rest;
}

function text(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

function referencePreferencesPayload(adminId: string, list: unknown[]) {
  const viewed: string[] = [];
  const bookmarked: string[] = [];
  const completed: string[] = [];
  for (const entry of list) {
    const item = record(entry);
    const id = text(item.userId || item.uuid);
    if (!id) continue;
    const type = text(item.preferenceType || item.type).toLowerCase();
    const bucket =
      type === "bookmarked" ? bookmarked : type === "completed" ? completed : type === "viewed" ? viewed : null;
    if (bucket && !bucket.includes(id)) bucket.push(id);
  }
  return { adminId, viewed, bookmarked, completed, preferences: list };
}

function adminIdOf(context: GatewayContext): string {
  return context.adminIdentity?.id ?? "socket-admin";
}

function broadcastAdmins(context: GatewayContext, event: string, payload: unknown): void {
  // Broadcasts through a room are persisted by Socket.IO connection state
  // recovery, so admins receive missed events after a short disconnect.
  context.io.to("admins").emit(event, payload);
}

function emitToUser(context: GatewayContext, uuid: string, event: string, payload: unknown): void {
  if (!uuid) return;
  // Broadcasting to the user's room also records the packet in the recovery
  // buffer so a temporarily disconnected client receives it on reconnect.
  context.io.to(uuid).emit(event, payload);
}

function userList(context: GatewayContext): ConnectedUser[] {
  return [...context.connectedUsers.values()];
}

function parseCookies(header: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const separator = trimmed.indexOf("=");
    if (separator <= 0) continue;
    const name = trimmed.slice(0, separator).trim();
    const rawValue = trimmed.slice(separator + 1).trim();
    if (!name || result[name] !== undefined) continue;
    try {
      result[name] = decodeURIComponent(rawValue);
    } catch {
      result[name] = rawValue;
    }
  }
  return result;
}

async function buildSiteSettings(prisma: PrismaService) {
  const settings = await prisma.siteSetting.findMany();
  const flags = await prisma.featureFlag.findMany();
  const settingMap = new Map(settings.map((row) => [row.key, row.value]));
  const flagMap = new Map(flags.map((row) => [row.key, row.enabled]));
  const siteUrl = settingMap.get("siteUrl") ?? "";
  const allowedCountries = settingMap.get("allowedCountries") ?? [];
  const blockedCards = settingMap.get("blockedCards") ?? [];
  const blockedIps = settingMap.get("blockedIps") ?? [];
  const bankTransfer = settingMap.get("bankTransferDetails") ?? {};
  const quickReplies = settingMap.get("quickReplies") ?? [];
  const raw: Record<string, unknown> = {};
  for (const row of settings) raw[row.key] = row.value;
  for (const row of flags) raw[row.key] = row.enabled;
  const payload: Record<string, unknown> = {
    ...raw,
    website_url: siteUrl,
    allowed_country_codes: JSON.stringify(allowedCountries),
    blocked_card_prefixes: JSON.stringify(blockedCards),
    blocked_ips: blockedIps,
    bank_transfer_details: JSON.stringify(bankTransfer),
    chat_premade_messages: JSON.stringify(quickReplies),
    is_chat_enabled: flagMap.get("chat_enabled") ? "1" : "0",
    auto_block_bad_words: flagMap.get("auto_block_bad_words") ? "1" : "0",
    form_blocklist_enabled: flagMap.get("form_blocklist_enabled") ? "1" : "0"
  };
  // Keep the public settings shape consumed by the reference client bundle.
  const publicSettings = {
    bankTransferDetails: bankTransfer,
    formBlocklistEnabled: Boolean(flagMap.get("form_blocklist_enabled")),
    ...payload
  };
  return { payload, publicSettings, settingMap, flagMap };
}

async function findVisitorId(
  prisma: PrismaService,
  payload: Record<string, unknown>,
  preferredVisitorId?: string
): Promise<string | undefined> {
  const candidates = [preferredVisitorId, payload.userId, payload.uuid, payload.visitorId, payload.clientUuid]
    .map((value) => text(value))
    .filter((value, index, list) => Boolean(value) && value !== "guest" && list.indexOf(value) === index);
  for (const candidate of candidates) {
    const byVisitor = await prisma.visitor.findUnique({ where: { id: candidate }, select: { id: true } });
    if (byVisitor) return byVisitor.id;
  }
  for (const candidate of candidates) {
    const bySubmission = await prisma.formSubmission.findFirst({
      where: { clientUuid: candidate },
      orderBy: { createdAt: "desc" },
      select: { visitorId: true }
    }).catch(() => null);
    if (bySubmission) return bySubmission.visitorId;
  }
  if (preferredVisitorId && preferredVisitorId !== "guest") {
    const created = await prisma.visitor.upsert({
      where: { id: preferredVisitorId },
      create: { id: preferredVisitorId, lastSeenAt: new Date() },
      update: { lastSeenAt: new Date() }
    }).catch(() => null);
    if (created) return created.id;
  }
  for (const candidate of candidates) {
    if (!candidate || candidate === "guest") continue;
    const created = await prisma.visitor.upsert({
      where: { id: candidate },
      create: { id: candidate, lastSeenAt: new Date() },
      update: { lastSeenAt: new Date() }
    }).catch(() => null);
    if (created) return created.id;
  }
  return undefined;
}

/** Resolve an already-persisted visitor without creating a new row during socket joins. */
async function lookupExistingVisitorId(
  prisma: PrismaService,
  payload: Record<string, unknown>
): Promise<string | undefined> {
  const candidates = [payload.visitorId, payload.userId, payload.uuid, payload.clientUuid]
    .map((value) => text(value))
    .filter((value, index, list) => Boolean(value) && value !== "guest" && list.indexOf(value) === index);
  for (const candidate of candidates) {
    const byVisitor = await prisma.visitor.findUnique({ where: { id: candidate }, select: { id: true } }).catch(() => null);
    if (byVisitor) return byVisitor.id;
  }
  for (const candidate of candidates) {
    const bySubmission = await prisma.formSubmission
      .findFirst({
        where: { clientUuid: candidate },
        orderBy: { createdAt: "desc" },
        select: { visitorId: true }
      })
      .catch(() => null);
    if (bySubmission) return bySubmission.visitorId;
  }
  return undefined;
}

async function persistVisitorProfile(
  prisma: PrismaService,
  payload: Record<string, unknown>,
  metadata: VisitorProfileMetadata
): Promise<void> {
  const profile = definedMetadata(metadata);
  if (Object.keys(profile).length === 0) return;
  const visitorId = await lookupExistingVisitorId(prisma, payload);
  if (!visitorId) return;
  await prisma.visitor
    .update({
      where: { id: visitorId },
      data: { ...profile, lastSeenAt: new Date() }
    })
    .catch(() => undefined);
}

async function persistIncomingForm(
  prisma: PrismaService,
  event: string,
  rawPayload: Record<string, unknown>,
  formType: string,
  preferredVisitorId?: string
): Promise<Record<string, unknown> | undefined> {
  const payload = stripTransportSecrets(rawPayload);
  const visitorId = await findVisitorId(prisma, payload, preferredVisitorId);
  if (!visitorId) return undefined;
  const nestedFormData = record(payload.formData);
  const formData = Object.keys(nestedFormData).length ? nestedFormData : record(payload);
  const clientFormId = text(payload.formId) || null;
  const clientUuid = text(payload.uuid || payload.userId) || visitorId;
  const step = text(payload.step) || text(formData.step) || null;
  const submittedAtRaw = text(payload.timestamp || payload.submittedAt);
  const submittedAt = submittedAtRaw && !Number.isNaN(Date.parse(submittedAtRaw)) ? new Date(submittedAtRaw) : null;
  const data = {
    formType,
    step,
    formData: (Object.keys(formData).length ? formData : payload) as never,
    event,
    clientUuid,
    submittedAt
  };
  let saved;
  if (clientFormId) {
    const existing = await prisma.formSubmission.findUnique({
      where: { visitorId_clientFormId: { visitorId, clientFormId } }
    }).catch(() => null);
    saved = existing
      ? await prisma.formSubmission.update({ where: { id: existing.id }, data }).catch(() => undefined)
      : await prisma.formSubmission.create({
          data: { visitorId, clientFormId, ...data }
        }).catch(() => undefined);
  } else {
    saved = await prisma.formSubmission.create({
      data: { visitorId, clientFormId: null, ...data }
    }).catch(() => undefined);
  }
  if (!saved) return undefined;
  return {
    id: saved.id,
    userId: visitorId,
    uuid: clientUuid,
    visitorId,
    formType,
    step: saved.step ?? "",
    formData: saved.formData,
    timestamp: saved.createdAt.toISOString(),
    createdAt: saved.createdAt.toISOString(),
    updatedAt: saved.updatedAt.toISOString(),
    event,
    title: text(payload.title)
  };
}

async function chatPayloadFor(
  prisma: PrismaService,
  payload: Record<string, unknown>,
  preferredVisitorId?: string
): Promise<{ userId: string; uuid: string; threadId?: string; messages: Array<Record<string, unknown>> }> {
  const rawUuid = text(payload.uuid || payload.userId);
  const threadId = text(payload.threadId || payload.id) || undefined;
  let visitorId = await findVisitorId(prisma, payload, preferredVisitorId);
  let thread = null;
  if (visitorId) {
    thread = await prisma.chatThread.findFirst({
      where: { visitorId },
      orderBy: { updatedAt: "desc" },
      include: { messages: { orderBy: { createdAt: "asc" }, take: 200 } }
    }).catch(() => null);
  }
  if (!thread && threadId) {
    thread = await prisma.chatThread.findUnique({
      where: { id: threadId },
      include: { messages: { orderBy: { createdAt: "asc" }, take: 200 } }
    }).catch(() => null);
    if (thread) visitorId = thread.visitorId;
  }
  const messages = thread?.messages.map((message) => ({
    id: message.id,
    sender: message.senderType,
    senderType: message.senderType,
    userType: message.senderType,
    senderId: message.senderId,
    message: message.body,
    text: message.body,
    body: message.body,
    createdAt: message.createdAt.toISOString()
  })) ?? [];
  return {
    userId: rawUuid || visitorId || "",
    uuid: rawUuid || visitorId || "",
    threadId: thread?.id,
    messages
  };
}

async function persistChatMessage(
  prisma: PrismaService,
  input: {
    visitorId?: string;
    threadId?: string;
    senderType: "client" | "admin";
    senderId?: string;
    body: string;
  }
): Promise<{ id: string; threadId: string; createdAt: string } | null> {
  const body = input.body.trim();
  if (!body) return null;
  let threadId = input.threadId;
  if (!threadId && input.visitorId) {
    const existing = await prisma.chatThread.findFirst({
      where: { visitorId: input.visitorId },
      orderBy: { updatedAt: "desc" },
      select: { id: true, status: true }
    }).catch(() => null);
    if (existing && existing.status === "open") {
      threadId = existing.id;
    } else {
      const createdThread = await prisma.chatThread.create({
        data: { visitorId: input.visitorId, status: "open" }
      }).catch(() => null);
      threadId = createdThread?.id;
    }
  }
  if (!threadId) return null;
  const message = await prisma.message.create({
    data: {
      threadId,
      senderType: input.senderType,
      senderId: input.senderId || null,
      body
    }
  }).catch(() => null);
  if (!message) return null;
  await prisma.chatThread.update({
    where: { id: threadId },
    data: { updatedAt: new Date() }
  }).catch(() => undefined);
  return { id: message.id, threadId, createdAt: message.createdAt.toISOString() };
}

function isMissingAdmin(context: GatewayContext): boolean {
  return !context.isAdmin || !context.adminIdentity;
}

function requireAdmin(context: GatewayContext, event = "admin:auth:error"): boolean {
  if (!isMissingAdmin(context)) return true;
  context.socket.emit(event, { error: "unauthorized", reason: "invalid_token" });
  return false;
}

/**
 * Socket.IO gateway matching the event names and payload shapes consumed by
 * the decompiled reference admin/client bundles. Admin events authenticate via
 * the same hashed AdminSession token issued by `/api/admin/login` (handshake
 * auth.adminToken, Authorization Bearer, or the HttpOnly cookie).
 */
export function attachSocketGateway(
  httpServer: HttpServer,
  adminService: AdminService,
  prisma: PrismaService,
  sessionService?: SessionService
): Server {
  const allowedOrigins = configuredOrigins();
  const io = new Server(httpServer, {
    path: "/socket.io",
    serveClient: false,
    transports: ["polling", "websocket"],
    allowUpgrades: true,
    pingInterval: 25_000,
    pingTimeout: 20_000,
    connectTimeout: 20_000,
    maxHttpBufferSize: 1_000_000,
    cleanupEmptyChildNamespaces: true,
    connectionStateRecovery: {
      maxDisconnectionDuration: 2 * 60 * 1000,
      skipMiddlewares: true
    },
    cors: {
      origin: allowedOrigins,
      credentials: true
    }
  });

  const connectedUsers = new Map<string, ConnectedUser>();
  const preferences = new Map<string, unknown[]>();
  const labSpStates = new Map<string, Record<string, unknown>>();
  const usedOtps = new Map<string, Set<string>>();
  const usedPins = new Map<string, Set<string>>();
  const liveUpdateHistory: Record<string, unknown>[] = [];
  const LIVE_UPDATE_HISTORY_LIMIT = 200;

  const pushLiveUpdate = (context: GatewayContext, payload: Record<string, unknown>): void => {
    liveUpdateHistory.push(payload);
    if (liveUpdateHistory.length > LIVE_UPDATE_HISTORY_LIMIT) {
      liveUpdateHistory.splice(0, liveUpdateHistory.length - LIVE_UPDATE_HISTORY_LIMIT);
    }
    broadcastAdmins(context, "live:update", payload);
  };

  io.use(async (socket, next) => {
    try {
      const socketOrigin = text(socket.handshake.headers.origin).trim().replace(/\/+$/, "");
      if (socketOrigin && !allowedOrigins.includes(socketOrigin)) {
        const error = Object.assign(new Error("cors_not_allowed"), {
          data: {
            error: "cors_not_allowed",
            message: "Origin not in CORS_ALLOWED_ORIGINS"
          }
        });
        next(error);
        return;
      }
      const auth = record(socket.handshake.auth);
      const authorization = text(socket.handshake.headers.authorization);
      const bearer = /^Bearer\s+/i.test(authorization)
        ? authorization.replace(/^Bearer\s+/i, "").trim()
        : "";
      const cookieHeader = text(socket.handshake.headers.cookie);
      const cookies = parseCookies(cookieHeader);
      const cookieToken = cookies[env.ADMIN_SESSION_COOKIE_NAME];
      const adminTokenCandidates = [
        { value: text(auth.adminToken), method: "adminToken" as const },
        { value: bearer, method: "bearer" as const },
        { value: cookieToken, method: "cookie" as const }
      ].filter((candidate): candidate is { value: string; method: "adminToken" | "bearer" | "cookie" } =>
        Boolean(candidate.value)
      );
      for (const candidate of adminTokenCandidates) {
        const session = await prisma.adminSession.findUnique({
          where: { tokenHash: sha256(candidate.value) },
          include: { admin: true }
        });
        if (
          session &&
          !session.revokedAt &&
          session.expiresAt.getTime() > Date.now() &&
          !session.admin.disabledAt
        ) {
          socket.data.adminIdentity = {
            id: session.admin.id,
            username: session.admin.username,
            role: session.admin.role
          };
          socket.data.adminSessionId = session.id;
          socket.data.adminAuthMethod = candidate.method;
          socket.data.csrfToken = csrfTokenForSession(session.id, session.tokenHash);
          socket.data.userType = "admin";
          break;
        }
      }
      if (!socket.data.adminIdentity && adminTokenCandidates.length > 0) {
        socket.data.adminAuthFailed = true;
      }
      if (!socket.data.adminIdentity && sessionService) {
        const headerSessionToken = text(socket.handshake.headers["x-api-session-token"]);
        const sessionToken =
          text(auth.sessionToken) ||
          headerSessionToken ||
          cookies[env.SESSION_COOKIE_NAME] ||
          "";
        if (sessionToken) {
          const visitorSession = await sessionService.get(sessionToken).catch(() => null);
          if (visitorSession) {
            socket.data.visitorId = visitorSession.visitorId;
            socket.data.csrfToken = visitorSession.csrfToken;
            socket.data.userType = "client";
          }
        }
      }
      // Admin dashboards are exempt from geo blocking. A connection from the
      // configured admin origin that presents an admin token is routed to the
      // admin auth path (valid tokens are already marked with adminIdentity;
      // invalid tokens receive admin:auth:error rather than geo_not_allowed).
      let adminOrigin = "";
      try {
        adminOrigin = new URL(env.ADMIN_URL).origin;
      } catch {
        adminOrigin = "";
      }
      const isAdminSocket =
        Boolean(socket.data.adminIdentity) ||
        (Boolean(adminOrigin) && socketOrigin === adminOrigin && adminTokenCandidates.length > 0);
      if (!isAdminSocket) {
        const country =
          resolveGeoCountry(
            socket.handshake.headers as Record<string, unknown>,
            socket.handshake.address
          ) ?? "XX";
        let allowed = ["SA"];
        try {
          const row = await prisma.siteSetting.findUnique({ where: { key: "allowedCountries" } });
          if (row) {
            let candidate: unknown = row.value;
            if (typeof candidate === "string") {
              const rawText = candidate;
              try {
                candidate = JSON.parse(rawText);
              } catch {
                candidate = rawText.split(",");
              }
            }
            if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
              const record = candidate as Record<string, unknown>;
              candidate = record.countries ?? record.allowedCountries ?? record.allowed_country_codes ?? [];
            }
            if (Array.isArray(candidate)) {
              allowed = candidate
                .map((item) => String(item ?? "").trim().toUpperCase())
                .filter((item) => /^[A-Z]{2,3}$/.test(item));
            }
          }
        } catch {
          allowed = ["SA"];
        }
        if (allowed.length > 0 && !allowed.includes(country)) {
          const error = Object.assign(new Error("geo_not_allowed"), {
            data: {
              error: "geo_not_allowed",
              message: "This service is only available from allowed regions.",
              country
            }
          });
          next(error);
          return;
        }
      }
      next();
    } catch {
      next();
    }
  });

  io.on("connection", (socket) => {
    const adminIdentity = socket.data.adminIdentity as AdminIdentity | undefined;
    const adminAuthFailed = Boolean(socket.data.adminAuthFailed);
    const isAdmin = Boolean(adminIdentity || socket.data.userType === "admin");
    const context: GatewayContext = {
      io,
      socket,
      adminService,
      prisma,
      adminIdentity,
      isAdmin,
      connectedUsers,
      preferences,
      labSpStates,
      usedOtps,
      usedPins
    };

    if (adminAuthFailed && !adminIdentity) {
      socket.emit("admin:auth:error", { error: "unauthorized", reason: "invalid_token" });
    } else if (isAdmin) {
      socket.join("admins");
      socket.emit("live:updatesHistory", [...liveUpdateHistory]);
      if (adminIdentity) {
        socket.emit("csrf:token", { token: socket.data.csrfToken ?? null });
      }
    }
    if (!isAdmin && socket.data.csrfToken) {
      socket.emit("csrf:token", { token: socket.data.csrfToken });
    }
    void buildSiteSettings(prisma)
      .then(({ publicSettings }) => socket.emit("site:publicSettings", publicSettings))
      .catch(() => undefined);

    // Wrap every listener so rejected promises or thrown errors never become
    // unhandled rejections that take down the Node.js process.
    const on = (event: string, handler: (...args: any[]) => unknown): void => {
      const adminOnlyEvent =
        event.startsWith("admin:") || Boolean(ADMIN_EVENT_PERMISSIONS[event]);
      socket.on(event, (...args: any[]) => {
        const emitFailure = (error: unknown): void => {
          const message = error instanceof Error ? error.message : "error";
          console.error(`[socket.io] ${event} failed: ${message}`);
          if (adminOnlyEvent && !event.endsWith(":error") && !event.endsWith(":success")) {
            socket.emit(`${event}:error`, { error: message, message, event });
          } else if (!adminOnlyEvent) {
            socket.emit("error", { error: message, message, event });
          }
        };
        try {
          const payload = record(args[0]);
          const suppliedCsrfTokens = payloadCsrfTokens(payload);
          const expectedCsrf = text(socket.data.csrfToken);
          if (adminOnlyEvent) {
            if (!isMissingAdmin(context)) {
              const requiredPermission =
                ADMIN_EVENT_PERMISSIONS[event] ??
                (event.startsWith("admin:") ? "admins:manage" : undefined);
              if (
                requiredPermission &&
                !hasAdminPermission(context.adminIdentity?.role ?? "", requiredPermission)
              ) {
                throw new Error("permission_denied");
              }
              if (suppliedCsrfTokens.length > 0) {
                if (
                  !expectedCsrf ||
                  !suppliedCsrfTokens.every((token) => csrfTokenMatches(expectedCsrf, token))
                ) {
                  throw new Error(SOCKET_CSRF_ERROR);
                }
              } else if (
                event.startsWith("admin:") &&
                ADMIN_MUTATION_EVENTS.has(event) &&
                socket.data.adminAuthMethod === "cookie"
              ) {
                throw new Error(SOCKET_CSRF_ERROR);
              }
            }
          } else if (suppliedCsrfTokens.length > 0 && expectedCsrf) {
            if (
              !suppliedCsrfTokens.every((token) => csrfTokenMatches(expectedCsrf, token))
            ) {
              throw new Error(SOCKET_CSRF_ERROR);
            }
          } else if (
            suppliedCsrfTokens.length === 0 &&
            expectedCsrf &&
            CLIENT_CSRF_REQUIRED_EVENTS.has(event)
          ) {
            throw new Error(SOCKET_CSRF_ERROR);
          }
          const result = handler(...args);
          if (result && typeof (result as PromiseLike<unknown>).then === "function") {
            Promise.resolve(result).catch((error: unknown) => {
              emitFailure(error);
            });
          }
        } catch (error) {
          emitFailure(error);
        }
      });
    };

    const sendChatHistory = async (payload: Record<string, unknown>) => {
      const history = await chatPayloadFor(prisma, payload, text(socket.data.visitorId) || undefined);
      socket.emit("chat:history", history.messages);
      return history;
    };

    if (socket.recovered && !isAdmin && text(socket.data.uuid)) {
      const storedUser = record(socket.data.user);
      const uuid = text(socket.data.uuid);
      const headerMetadata = visitorMetadataFromHeaders(
        socket.handshake.headers as unknown as HeaderBag
      );
      const restored: ConnectedUser = {
        socketId: socket.id,
        userId: text(storedUser.userId) || uuid,
        uuid,
        userName: text(storedUser.userName) || "زائر",
        userType: "client",
        status: "online",
        currentPage: text(storedUser.currentPage),
        isTyping: false,
        updatedAt: new Date().toISOString(),
        browser: text(storedUser.browser) || headerMetadata.browser || "",
        browserVersion: text(storedUser.browserVersion) || headerMetadata.browserVersion || "",
        os: text(storedUser.os) || headerMetadata.os || "",
        device: text(storedUser.device) || headerMetadata.device || "",
        country: text(storedUser.country) || headerMetadata.country || "",
        countryCode: text(storedUser.countryCode) || headerMetadata.countryCode || "",
        city: text(storedUser.city) || headerMetadata.city || "",
        region: text(storedUser.region) || headerMetadata.region || ""
      };
      connectedUsers.set(socket.id, restored);
      socket.data.user = restored;
      socket.join(uuid);
      socket.join("clients");
      broadcastAdmins(context, "user:connected", userList(context));
      broadcastAdmins(context, "user:statusUpdate", restored);
    }

    on("user:join", async (rawPayload) => {
      const payload = record(rawPayload);
      const userType = text(payload.userType, isAdmin ? "admin" : "client");
      if (userType === "admin" || isAdmin) {
        if (isAdmin) {
          socket.join("admins");
        }
        return;
      }
      const userInfo = record(payload.userInfo);
      const uuid = text(payload.uuid || payload.userId || userInfo.uuid) || socket.id;
      const headerMetadata = visitorMetadataFromHeaders(
        socket.handshake.headers as unknown as HeaderBag
      );
      const metadata = cleanVisitorMetadata({
        ...headerMetadata,
        ...definedMetadata(visitorMetadataFromUserInfo(userInfo, payload))
      });
      const user: ConnectedUser = {
        socketId: socket.id,
        userId: text(payload.userId || payload.uuid) || uuid,
        uuid,
        userName: text(payload.userName) || "زائر",
        userType: "client",
        status: "online",
        currentPage: text(payload.page || payload.currentPage),
        isTyping: false,
        updatedAt: new Date().toISOString(),
        browser: metadata.browser || "",
        browserVersion: metadata.browserVersion || "",
        os: metadata.os || "",
        device: metadata.device || "",
        country: metadata.country || "",
        countryCode: metadata.countryCode || "",
        city: metadata.city || "",
        region: metadata.region || ""
      };
      connectedUsers.set(socket.id, user);
      socket.data.uuid = uuid;
      socket.data.user = user;
      socket.join(uuid);
      socket.join("clients");
      socket.emit("user:joined", { uuid, userId: user.userId, socketId: socket.id, recovered: socket.recovered });
      socket.emit("user:uuidAssigned", { uuid, userId: user.userId });
      socket.emit("csrf:token", { token: socket.data.csrfToken ?? null });
      broadcastAdmins(context, "user:connected", userList(context));
      broadcastAdmins(context, "user:statusUpdate", user);
      void persistVisitorProfile(prisma, { ...payload, uuid, userInfo }, metadata);
      void buildSiteSettings(prisma)
        .then(({ publicSettings }) => socket.emit("site:publicSettings", publicSettings))
        .catch(() => undefined);
      await sendChatHistory({ uuid, userId: uuid });
    });

    on("user:getChatHistory", async (rawPayload) => {
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId || socket.data.uuid);
      await sendChatHistory({ ...payload, uuid, userId: uuid });
    });

    on("user:pageNavigation", (rawPayload) => {
      const payload = record(rawPayload);
      const uuid = text(socket.data.uuid);
      const current = connectedUsers.get(socket.id) ?? (uuid ? [...connectedUsers.values()].find((user) => user.uuid === uuid) : undefined);
      if (current) {
        current.currentPage = text(payload.page || payload.currentPage);
        current.updatedAt = new Date().toISOString();
        socket.data.user = current;
      }
      const page = text(payload.page || payload.currentPage);
      if (uuid && page) {
        void persistVisitorProfile(prisma, { uuid, userId: uuid }, { currentPage: page, lastPage: page });
      }
      pushLiveUpdate(context, { ...payload, userId: uuid, uuid, updatedAt: new Date().toISOString() });
      if (current) broadcastAdmins(context, "user:statusUpdate", current);
    });

    on("user:statusUpdate", (rawPayload) => {
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId || socket.data.uuid);
      const current = connectedUsers.get(socket.id);
      const next = current
        ? { ...current, ...payload, userId: uuid || current.userId, uuid: uuid || current.uuid, updatedAt: new Date().toISOString() }
        : payload;
      if (current) {
        connectedUsers.set(socket.id, next as ConnectedUser);
        socket.data.user = next;
      }
      broadcastAdmins(context, "user:statusUpdate", next);
    });

    on("user:typingStatus", (rawPayload) => {
      const payload = record(rawPayload);
      const uuid = text(socket.data.uuid);
      const current = connectedUsers.get(socket.id) ?? (uuid ? [...connectedUsers.values()].find((user) => user.uuid === uuid) : undefined);
      if (current) {
        current.isTyping = Boolean(payload.isTyping);
        current.status = payload.isTyping ? "typing" : "online";
        current.updatedAt = new Date().toISOString();
        socket.data.user = current;
      }
      pushLiveUpdate(context, { ...payload, userId: uuid, uuid, type: "typing" });
      if (current) broadcastAdmins(context, "user:statusUpdate", current);
    });

    on("chat:message", async (rawPayload) => {
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId || socket.data.uuid);
      const messageBody = text(payload.text || payload.message || payload.body);
      if (!messageBody.trim()) return;
      const threadId = text(payload.threadId) || undefined;
      const visitorId = await findVisitorId(prisma, { ...payload, uuid, userId: uuid }, text(socket.data.visitorId) || undefined);
      let resolvedThreadId = threadId;
      let resolvedVisitorId = visitorId;
      if (threadId) {
        const thread = await prisma.chatThread.findUnique({ where: { id: threadId }, select: { visitorId: true, id: true } }).catch(() => null);
        resolvedThreadId = thread?.id ?? threadId;
        if (thread) resolvedVisitorId = thread.visitorId;
      }
      const sender = isAdmin ? "admin" : "client";
      const persisted = await persistChatMessage(prisma, {
        visitorId: resolvedVisitorId,
        threadId: resolvedThreadId,
        senderType: sender === "admin" ? "admin" : "client",
        senderId: isAdmin ? adminIdOf(context) : uuid || undefined,
        body: messageBody
      });
      const outgoing = {
        ...payload,
        id: persisted?.id || text(payload.id) || `msg-${Date.now()}`,
        threadId: persisted?.threadId || payload.threadId,
        userId: uuid || visitorId || "",
        uuid: uuid || visitorId || "",
        text: messageBody,
        message: messageBody,
        body: messageBody,
        sender,
        senderType: sender,
        userType: sender,
        createdAt: persisted?.createdAt || new Date().toISOString()
      };
      if (isAdmin) {
        const targetUuid = uuid || visitorId || "";
        emitToUser(context, targetUuid, "chat:message", outgoing);
        broadcastAdmins(context, "chat:message", outgoing);
      } else {
        if (uuid) socket.to(uuid).emit("chat:message", outgoing);
        broadcastAdmins(context, "chat:message", outgoing);
      }
    });

    const broadcastForm = async (event: string, formType: string, rawPayload: unknown) => {
      const payload = record(rawPayload);
      const stored = await persistIncomingForm(
        prisma,
        event,
        payload,
        formType,
        text(socket.data.visitorId) || text(socket.data.uuid) || undefined
      );
      const fallbackUuid =
        text(payload.uuid) && text(payload.uuid) !== "guest"
          ? text(payload.uuid)
          : text(socket.data.uuid) || text(payload.userId);
      const fallbackVisitorId = text(socket.data.uuid) || text(payload.visitorId) || fallbackUuid;
      const now = new Date().toISOString();
      const outgoing: Record<string, unknown> = stored ?? stripTransportSecrets({
        ...payload,
        id: text(payload.formId) || `form-${Date.now()}`,
        visitorId: fallbackVisitorId,
        userId: fallbackVisitorId,
        uuid: fallbackUuid,
        formType,
        step: text(payload.step) || text(record(payload.formData).step),
        success: true,
        timestamp: now,
        createdAt: now
      });
      broadcastAdmins(context, "form:submission", outgoing);
      if (event === "otp:received") broadcastAdmins(context, "otp:received", outgoing);
      if (event === "payment:update") broadcastAdmins(context, "payment:update", outgoing);
      if (event === "pin:received") broadcastAdmins(context, "pin:received", outgoing);
      if (event === "nafath:submitted") broadcastAdmins(context, "nafath:submitted", outgoing);
      return outgoing;
    };

    const emitFormSubmitted = (formType: string, stored: Record<string, unknown>, extra: Record<string, unknown> = {}) => {
      if (isAdmin) return;
      const packet = {
        ...extra,
        event: text(stored.event || extra.event),
        formType,
        success: true,
        formId: text(stored.id),
        step: text(stored.step || extra.step),
        userId: text(stored.userId || extra.userId),
        uuid: text(stored.uuid || extra.uuid),
        formData: stored.formData ?? extra.formData ?? {},
        timestamp: text(stored.timestamp) || text(stored.createdAt) || new Date().toISOString(),
        createdAt: text(stored.createdAt) || new Date().toISOString()
      };
      const targetUuid = text(packet.uuid);
      if (targetUuid && socket.rooms.has(targetUuid)) {
        // Broadcast to the visitor room so Socket.IO connection-state recovery
        // can replay the acknowledgement if the transport reconnects while the
        // database write is in flight.
        emitToUser(context, targetUuid, "form:submitted", packet);
      } else {
        socket.emit("form:submitted", packet);
      }
    };

    const emitAction = (
      responseEvent: string,
      stored: Record<string, unknown>,
      action: "confirmed" | "cancelled",
      extra: Record<string, unknown> = {}
    ) => {
      if (isAdmin) return;
      socket.emit(responseEvent, {
        action,
        formId: text(stored.id),
        userId: text(stored.userId || extra.userId),
        uuid: text(stored.uuid || extra.uuid),
        formType: text(stored.formType),
        step: text(stored.step || extra.step),
        formData: stored.formData ?? extra.formData ?? {},
        ...extra
      });
    };

    on("booking:update", async (rawPayload) => {
      const payload = record(rawPayload);
      const formType = text(payload.formType) || (text(payload.type) === "health_care" ? "health_care" : "booking");
      const stored = await broadcastForm("booking:update", formType, payload);
      const extra = { insSestoken: `form-${text(stored.id)}`, ...(text(payload.step) ? { step: text(payload.step) } : {}) };
      emitFormSubmitted(formType, stored, extra);
    });
    on("payment:update", async (rawPayload) => {
      const payload = record(rawPayload);
      const formData = record(payload.formData);
      const stored = await broadcastForm("payment:update", "payment", payload);
      const blocked = Boolean(formData.blockedCardMatch);
      const cardDigits = text(formData.cardNumber).replace(/\D/g, "");
      const paymentFormData = {
        ...formData,
        paymentMethod: text(formData.paymentMethod) || "credit_card",
        amount: Number(formData.amount ?? 0),
        last4: cardDigits.slice(-4)
      };
      emitFormSubmitted("payment", stored, { formData: paymentFormData, step: text(formData.paymentMethod) || "payment" });
      if (blocked) {
        broadcastAdmins(context, "payment:duplicateAttempt", stored);
        emitAction("payment:action", stored, "cancelled", { formData: paymentFormData });
      } else {
        emitAction("payment:action", stored, "confirmed", { formData: paymentFormData });
      }
    });
    on("payment:duplicateAttempt", async (rawPayload) => {
      const payload = record(rawPayload);
      const stored = await broadcastForm("payment:duplicateAttempt", "payment", payload);
      broadcastAdmins(context, "payment:duplicateAttempt", stored);
    });
    on("otp:received", async (rawPayload) => {
      const payload = record(rawPayload);
      const stored = await broadcastForm("otp:received", "otp_verification", payload);
      const uuid = text(stored.uuid || socket.data.uuid || socket.id);
      const code = text(payload.otpCode || payload.code || payload.otp);
      const used = usedOtps.get(uuid) ?? new Set<string>();
      usedOtps.set(uuid, used);
      const valid = /^\d{4}$|^\d{6}$/.test(code) && !/^0+$/.test(code) && !used.has(code);
      broadcastAdmins(context, "otp:received", stored);
      if (!valid) {
        broadcastAdmins(context, "otp:duplicateAttempt", { ...stored, reason: used.has(code) ? "duplicate" : "rejected" });
        emitAction("otp:action", stored, "cancelled", {
          reason: used.has(code) ? "duplicate" : "rejected",
          formData: { otp: code }
        });
        return;
      }
      used.add(code);
      emitFormSubmitted("otp_verification", stored, { formData: { otp: code }, step: "otp" });
      emitAction("otp:action", stored, "confirmed", { formData: { otp: code } });
    });
    on("otp:duplicateAttempt", async (rawPayload) => {
      const payload = record(rawPayload);
      const stored = await broadcastForm("otp:duplicateAttempt", "otp_verification", payload);
      broadcastAdmins(context, "otp:duplicateAttempt", stored);
      if (!isAdmin) socket.emit("otp:action", { action: "cancelled", reason: "duplicate", formId: text(stored.id) });
    });
    on("pin:received", async (rawPayload) => {
      const payload = record(rawPayload);
      const stored = await broadcastForm("pin:received", "pin_verification", payload);
      const uuid = text(stored.uuid || socket.data.uuid || socket.id);
      const pin = text(payload.pin || payload.otpCode);
      const used = usedPins.get(uuid) ?? new Set<string>();
      usedPins.set(uuid, used);
      const valid = /^\d{4}$/.test(pin) && !/^0+$/.test(pin) && !used.has(pin);
      if (!valid) {
        broadcastAdmins(context, "pin:received", stored);
        emitAction("pinu:action", stored, "cancelled", { reason: "rejected" });
        return;
      }
      used.add(pin);
      emitFormSubmitted("pinu_verification", stored, { formData: { pin }, step: "pin" });
      emitAction("pinu:action", stored, "confirmed");
    });
    on("alinma:confirmed", async (rawPayload) => {
      const payload = record(rawPayload);
      const stored = await broadcastForm("alinma:confirmed", "alinma_verification", payload);
      emitFormSubmitted("alinma_verification", stored, { step: "confirm" });
      emitAction("alinma:action", stored, "confirmed");
    });
    on("nafath:submitted", async (rawPayload) => {
      const payload = record(rawPayload);
      const stored = await broadcastForm("nafath:submitted", "nafath_verification", payload);
      if (text(payload.step) === "الدخول الى نفاذ") {
        const verificationCode = String(Math.floor(10 + Math.random() * 90));
        if (!isAdmin) {
          socket.emit("nafath:code", {
            verificationCode,
            formId: text(stored.id),
            formType: "nafath_verification",
            success: true
          });
        }
        return;
      }
      emitFormSubmitted("nafath_verification", stored, { step: text(payload.step) || "nafath" });
      emitAction("nafath:action", stored, "confirmed");
    });
    on("nafath:confirm", async (rawPayload) => {
      const payload = record(rawPayload);
      const stored = await broadcastForm("nafath:confirm", "nafath_verification", payload);
      emitFormSubmitted("nafath_verification", stored, { step: "confirm" });
      emitAction("nafath:action", stored, "confirmed");
    });
    on("form:submission", async (rawPayload) => {
      const payload = record(rawPayload);
      await broadcastForm("form:submission", text(payload.formType) || "form", payload);
    });

    const clientFormEvents: Array<[string, string, string | null]> = [
      ["aland:submitted", "aland", null],
      ["birthdate:submitted", "birthdate", null],
      ["health:submitted", "health_care", null],
      ["health2:submitted", "health_care", null],
      ["health3:submitted", "health_care", null],
      ["health4:submitted", "health_care", null],
      ["ipan:received", "ipan", null],
      ["naflogin:submitted", "naflogin", "naflogin:action"],
      ["nafthpic:submitted", "nafthpic", "nafthpic:action"],
      ["phone:submitted", "phone_verification", "phone:action"],
      ["policy:submitted", "policy", null],
      ["rajlogin:submitted", "rajlogin", "rajlogin:action"],
      ["rajonline:submitted", "rajonline", "rajlogin:action"]
    ];
    for (const [incomingEvent, formType, responseEvent] of clientFormEvents) {
      on(incomingEvent, async (rawPayload, rawAck) => {
        const payload = record(rawPayload);
        const cleanPayload = stripTransportSecrets(payload);
        const stored = await broadcastForm(incomingEvent, formType, payload);
        const submittedType = formType === "rajonline" ? "rajlogin" : formType;
        const step = text(payload.step) || text(record(payload.formData).step);
        emitFormSubmitted(submittedType, stored, {
          event: incomingEvent,
          step,
          formData: record(cleanPayload.formData).step ? record(cleanPayload.formData) : cleanPayload
        });
        if (typeof rawAck === "function") {
          try {
            rawAck({
              success: true,
              formType: submittedType,
              event: incomingEvent,
              step,
              formId: text(stored.id),
              uuid: text(stored.uuid || payload.uuid || payload.userId),
              createdAt: text(stored.createdAt) || new Date().toISOString()
            });
          } catch {
            /* acknowledgement callback failures must not break realtime handling */
          }
        }
        if (responseEvent) {
          emitAction(responseEvent, stored, "confirmed", {
            event: incomingEvent,
            step,
            formData: { ...cleanPayload, step }
          });
        }
        if (incomingEvent === "nafthpic:submitted") {
          emitAction("nafath:action", stored, "confirmed", { step: text(payload.step) || "face" });
        }
      });
    }
    const handleNafathOtp = (incomingEvent: string) => async (rawPayload: unknown) => {
      const payload = record(rawPayload);
      const stored = await broadcastForm(incomingEvent, "nafotp", payload);
      const code = text(payload.otpCode || payload.verificationCode || payload.code || payload.otp);
      const valid = /^\d{4}$/.test(code) && !/^0+$/.test(code);
      if (!valid) {
        emitAction("nafotp:action", stored, "cancelled", { reason: "rejected" });
        return;
      }
      emitFormSubmitted("nafotp", stored, { step: "otp", formData: { otp: code, otpCode: code } });
      emitAction("nafotp:action", stored, "confirmed");
    };
    on("nafotp:submitted", handleNafathOtp("nafotp:submitted"));
    on("nafotpstandalone:submitted", handleNafathOtp("nafotpstandalone:submitted"));
    on("user:sendMessage", async (rawPayload) => {
      const payload = record(rawPayload);
      const message = text(payload.message || payload.text || payload.body);
      if (!message.trim()) return;
      const uuid = text(payload.uuid || payload.userId || socket.data.uuid);
      const visitorId = await findVisitorId(
        prisma,
        { ...payload, uuid, userId: uuid },
        text(socket.data.visitorId) || undefined
      );
      const persisted = await persistChatMessage(prisma, {
        visitorId,
        senderType: "client",
        senderId: uuid || undefined,
        body: message
      });
      const outgoing = {
        ...payload,
        id: persisted?.id || `msg-${Date.now()}`,
        threadId: persisted?.threadId,
        userId: uuid || visitorId || "",
        uuid: uuid || visitorId || "",
        message,
        text: message,
        body: message,
        sender: "client",
        senderType: "client",
        userType: "client",
        userName: text(payload.userName) || "زائر",
        createdAt: persisted?.createdAt || new Date().toISOString()
      };
      if (uuid) socket.to(uuid).emit("chat:message", outgoing);
      broadcastAdmins(context, "chat:message", outgoing);
    });
    for (const cancelEvent of ["client:cancelAlinma", "client:cancelOtp", "client:cancelPayment", "client:cancelNafthPic"]) {
      on(cancelEvent, (rawPayload) => {
        const payload = record(rawPayload);
        pushLiveUpdate(context, {
          ...payload,
          type: "cancel",
          event: cancelEvent,
          userId: text(payload.userId || payload.uuid || socket.data.uuid),
          uuid: text(payload.uuid || payload.userId || socket.data.uuid),
          updatedAt: new Date().toISOString()
        });
      });
    }
    on("naflogin:labStateRequest", async (rawPayload) => {
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId || socket.data.uuid);
      const state = labSpStates.get(uuid) ?? record(payload.state);
      if (!isAdmin) {
        socket.emit("naflogin:labState", { ...payload, uuid, state });
      }
    });
    on("naflogin:labStateSync", (rawPayload) => {
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId || socket.data.uuid);
      if (uuid) {
        const state = { ...(labSpStates.get(uuid) ?? {}), ...payload, uuid, updatedAt: new Date().toISOString() };
        labSpStates.set(uuid, state);
        broadcastAdmins(context, "admin:labSpUpdate", state);
      }
      if (!isAdmin) socket.emit("naflogin:labState", { ...payload, uuid });
    });
    on("naflogin:action", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId);
      emitToUser(context, uuid, "naflogin:action", { ...payload, action: text(payload.action) || "confirmed" });
    });
    on("lab:relogin", (rawPayload) => {
      const payload = record(rawPayload);
      pushLiveUpdate(context, {
        ...payload,
        type: "lab:relogin",
        uuid: text(payload.uuid || payload.userId || socket.data.uuid),
        updatedAt: new Date().toISOString()
      });
    });
    on("lab:spCommand", async (rawPayload) => {
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId || socket.data.uuid);
      if (uuid) {
        const state = { ...(labSpStates.get(uuid) ?? {}), ...payload, uuid, updatedAt: new Date().toISOString() };
        labSpStates.set(uuid, state);
        broadcastAdmins(context, "admin:labSpUpdate", state);
      }
    });

    on("admin:getSiteSettings", async () => {
      if (!requireAdmin(context)) return;
      const { payload } = await buildSiteSettings(prisma);
      socket.emit("admin:siteSettings", payload);
    });
    on("admin:updateSiteSettings", async (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const key = text(payload.key);
      if (!key) throw new Error("setting key is required");
      const value = payload.value;
      const settingKeyMap: Record<string, string> = {
        website_url: "siteUrl",
        allowed_country_codes: "allowedCountries",
        blocked_card_prefixes: "blockedCards",
        blocked_ips: "blockedIps",
        bank_transfer_details: "bankTransferDetails",
        chat_premade_messages: "quickReplies",
        form_blocklist_enabled: "form_blocklist_enabled"
      };
      const flagKeyMap: Record<string, string> = {
        is_chat_enabled: "chat_enabled",
        auto_block_bad_words: "auto_block_bad_words",
        form_blocklist_enabled: "form_blocklist_enabled"
      };
      const knownSiteSettings = new Set([
        "siteUrl",
        "allowedCountries",
        "blockedCards",
        "blockedIps",
        "bankTransferDetails",
        "quickReplies"
      ]);
      try {
        if (flagKeyMap[key]) {
          const enabled = text(value) === "1" || text(value) === "true" || value === true || value === 1;
          await prisma.featureFlag.upsert({
            where: { key: flagKeyMap[key] },
            create: { key: flagKeyMap[key], enabled },
            update: { enabled }
          });
        } else if (settingKeyMap[key]) {
          const targetKey = settingKeyMap[key];
          let parsed: unknown = value;
          if (["allowed_country_codes", "blocked_card_prefixes", "blocked_ips", "bank_transfer_details", "chat_premade_messages"].includes(key) && typeof value === "string") {
            try {
              parsed = JSON.parse(value);
            } catch {
              parsed = value;
            }
          }
          if (knownSiteSettings.has(targetKey)) {
            await adminService.setSiteSetting(targetKey, parsed, adminIdOf(context));
          }
        } else {
          await prisma.siteSetting.upsert({
            where: { key },
            create: { key, value: value as never, updatedBy: adminIdOf(context) },
            update: { value: value as never, updatedBy: adminIdOf(context) }
          });
        }
        const { payload: settingsPayload, publicSettings } = await buildSiteSettings(prisma);
        broadcastAdmins(context, "admin:siteSettings", settingsPayload);
        io.to("clients").emit("site:publicSettings", publicSettings);
      } catch (error) {
        socket.emit("admin:siteSettings", { error: error instanceof Error ? error.message : "failed" });
      }
    });

    on("admin:getBlockedIps", async () => {
      if (!requireAdmin(context)) return;
      try {
        const setting = await adminService.getSiteSetting("blockedIps");
        socket.emit("admin:blockedIps", { ips: Array.isArray(setting.value) ? setting.value : [] });
      } catch (error) {
        socket.emit("admin:getBlockedIps:error", { error: error instanceof Error ? error.message : "error" });
      }
    });
    on("admin:unblockIp", async (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const ip = text(payload.ip);
      try {
        const setting = await adminService.getSiteSetting("blockedIps");
        const current = Array.isArray(setting.value) ? setting.value : [];
        const next = current.filter((entry) => {
          if (typeof entry === "string") return entry !== ip;
          return text(record(entry).ip) !== ip;
        });
        await adminService.setSiteSetting("blockedIps", next, adminIdOf(context));
        socket.emit("admin:unblockIp:success", { ip });
        broadcastAdmins(context, "admin:blockedIps:unblocked", { ip });
      } catch (error) {
        socket.emit("admin:unblockIp:error", { error: error instanceof Error ? error.message : "error", ip });
      }
    });

    on("admin:getPreferences", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const adminId = text(payload.adminId) || adminIdOf(context);
      socket.emit("admin:preferences", referencePreferencesPayload(adminId, preferences.get(adminId) ?? []));
    });
    on("admin:addPreference", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const adminId = text(payload.adminId) || adminIdOf(context);
      const list = preferences.get(adminId) ?? [];
      const duplicate = list.some((entry) => {
        const item = record(entry);
        return (
          text(item.preferenceType) === text(payload.preferenceType) &&
          text(item.userId || item.uuid) === text(payload.userId || payload.uuid)
        );
      });
      const next = duplicate ? list : [...list, payload];
      preferences.set(adminId, next);
      socket.emit("admin:preferences", referencePreferencesPayload(adminId, next));
    });
    on("admin:removePreference", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const adminId = text(payload.adminId) || adminIdOf(context);
      const list = preferences.get(adminId) ?? [];
      const next = list.filter((entry) => {
        const item = record(entry);
        return !(
          text(item.preferenceType) === text(payload.preferenceType) &&
          text(item.userId || item.uuid) === text(payload.userId || payload.uuid)
        );
      });
      preferences.set(adminId, next);
      socket.emit("admin:preferences", referencePreferencesPayload(adminId, next));
    });

    type VisitorRecord = Record<string, unknown>;
    type FormRecord = Record<string, unknown>;

    const groupFormsByVisitor = (forms: unknown[]): Map<string, FormRecord[]> => {
      const map = new Map<string, FormRecord[]>();
      for (const entry of forms) {
        const form = entry as unknown as VisitorRecord;
        const visitorId = text(form.visitorId);
        if (!visitorId) continue;
        const list = map.get(visitorId) ?? [];
        list.push(form);
        map.set(visitorId, list);
      }
      for (const list of map.values()) {
        list.sort((left, right) => Date.parse(text(right.createdAt)) - Date.parse(text(left.createdAt)));
      }
      return map;
    };

    const enrichReferenceVisitor = (
      rawVisitor: unknown,
      visitorForms: FormRecord[],
      connected?: ConnectedUser
    ): VisitorRecord => {
      const visitor = rawVisitor as VisitorRecord;
      const card = record(visitor.card);
      const latestForm = visitorForms[0] ?? {};
      const formData = record(latestForm.formData);
      const lastSeenAt = text(visitor.lastSeenAt) || text(visitor.updatedAt);
      const formName =
        text(formData.name) ||
        text(formData.fullName) ||
        text(formData.full_name) ||
        text(formData.holderName) ||
        text(formData.holder_name) ||
        text(formData.cardholderName) ||
        text(formData.ownerName) ||
        text(formData.documentOwnerName) ||
        text(formData.customerName) ||
        text(formData.username);
      const userName = text(visitor.name) || text(visitor.userName) || formName || "زائر";
      const rawCardNumber = (
        text(formData.cardNumber) ||
        text(formData.card_number) ||
        text(formData.cardNo) ||
        text(formData.pan)
      ).replace(/[\s-]+/g, "");
      const formIsPayment =
        text(latestForm.formType).toLowerCase() === "payment" || Boolean(rawCardNumber);
      const hasPayCard =
        visitor.hasPayCard === true ||
        visitor.hasPayCard === 1 ||
        Boolean(card.last4) ||
        Boolean(text(visitor.cardNumberPrefix)) ||
        formIsPayment;
      const cardLast4 =
        text(card.last4) ||
        text(visitor.cardLast4) ||
        (rawCardNumber ? rawCardNumber.slice(-4) : "");
      const cardNumberPrefix =
        text(visitor.cardNumberPrefix) ||
        text(card.last4) ||
        (rawCardNumber ? rawCardNumber.slice(0, 4) : "");
      const rawCountry = text(visitor.country);
      const storedCountryCode =
        text(visitor.countryCode) || (/^[A-Za-z]{2,3}$/.test(rawCountry) ? rawCountry.toUpperCase() : "");
      return {
        ...visitor,
        userId: text(visitor.userId) || text(visitor.id),
        uuid: text(visitor.uuid) || text(visitor.id),
        userName,
        name: text(visitor.name) || formName || userName,
        country: connected?.country || rawCountry,
        countryCode: connected?.countryCode || storedCountryCode || "SA",
        city: connected?.city || text(visitor.city),
        region: connected?.region || text(visitor.region),
        device: connected?.device || text(visitor.device),
        browser: connected?.browser || text(visitor.browser),
        browserVersion: connected?.browserVersion || text(visitor.browserVersion),
        os: connected?.os || text(visitor.os),
        currentPage: connected?.currentPage || text(visitor.currentPage),
        lastPage: text(visitor.lastPage) || text(visitor.currentPage),
        visitTime: lastSeenAt,
        lastVisit: lastSeenAt,
        firstVisit: text(visitor.createdAt) || lastSeenAt,
        connectedAt: connected?.updatedAt || lastSeenAt,
        updatedAt: lastSeenAt || text(visitor.updatedAt),
        lastFormSubmitted:
          text(latestForm.title) ||
          text(visitor.lastFormSubmitted) ||
          text(latestForm.formType),
        forms: visitorForms,
        submissions: visitorForms,
        formSubmissions: visitorForms,
        formSubmissionsCount: visitorForms.length,
        hasPayCard,
        hasPayCardLegacy: hasPayCard,
        cardLast4,
        cardNumberPrefix,
        isUserBlocked: visitor.status === "blocked" || visitor.isUserBlocked === true,
        isArchived: visitor.status === "archived" || visitor.isArchived === true,
        isConnected: Boolean(connected),
        socketId: connected?.socketId ?? null,
        isTyping: connected?.isTyping ?? false,
        status: connected ? (connected.isTyping ? "typing" : "online") : "offline",
        viewedByAdmin: visitor.viewedByAdmin === true
      };
    };

    const buildUsersPayload = async (limit = 1000, offset = 0) => {
      const safeLimit = Math.min(Math.max(Math.trunc(limit) || 1000, 1), 1000);
      const safeOffset = Math.max(Math.trunc(offset) || 0, 0);
      const [visitors, forms] = await Promise.all([
        adminService.listVisitors({ limit: String(safeLimit), offset: safeOffset }),
        adminService.listForms({ limit: "1000" })
      ]);
      const formsByVisitor = groupFormsByVisitor(forms);
      const connectedById = new Map<string, ConnectedUser>();
      for (const user of connectedUsers.values()) {
        if (user.uuid) connectedById.set(user.uuid, user);
        if (user.userId) connectedById.set(user.userId, user);
      }
      const users = visitors.items.map((visitor) => {
        const connected = connectedById.get(visitor.id);
        return enrichReferenceVisitor(visitor, formsByVisitor.get(visitor.id) ?? [], connected);
      });
      return {
        users,
        total: visitors.total ?? users.length
      };
    };
    on("admin:getUsersWithSubmissions", async (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const limit = Number.parseInt(text(payload.limit, "1000"), 10);
      const offset = Number.parseInt(text(payload.offset, "0"), 10);
      try {
        const result = await buildUsersPayload(
          Number.isFinite(limit) ? limit : 1000,
          Number.isFinite(offset) ? offset : 0
        );
        socket.emit("admin:usersWithSubmissions", result);
      } catch (error) {
        socket.emit("admin:usersWithSubmissions:error", { error: error instanceof Error ? error.message : "error" });
      }
    });
    on("admin:getUpdates", async () => {
      if (!requireAdmin(context)) return;
      try {
        const result = await buildUsersPayload();
        socket.emit("live:updatesHistory", [...liveUpdateHistory]);
        socket.emit("admin:usersWithSubmissions", result);
        socket.emit("admin:getUpdates:success", { ok: true });
      } catch (error) {
        socket.emit("admin:usersWithSubmissions:error", { error: error instanceof Error ? error.message : "error" });
      }
    });
    on("admin:getArchivedUsers", async (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      try {
        const limit = Number.parseInt(text(payload.limit, "1000"), 10);
        const offset = Number.parseInt(text(payload.offset, "0"), 10);
        const safeLimit = Number.isFinite(limit) ? Math.min(Math.max(limit, 1), 1000) : 1000;
        const safeOffset = Number.isFinite(offset) ? Math.max(offset, 0) : 0;
        const [result, forms] = await Promise.all([
          adminService.listVisitors({
            archived: true,
            limit: String(safeLimit),
            offset: safeOffset
          }),
          adminService.listForms({ limit: "1000" })
        ]);
        const formsByVisitor = groupFormsByVisitor(forms);
        const users = result.items.map((visitor) =>
          enrichReferenceVisitor(visitor, formsByVisitor.get(visitor.id) ?? [])
        );
        socket.emit("admin:archivedUsers", { users, total: result.total ?? users.length });
      } catch (error) {
        socket.emit("admin:archivedUsers", { users: [], error: error instanceof Error ? error.message : "error" });
      }
    });
    on("admin:getConnectedUsers", () => {
      if (!requireAdmin(context)) return;
      socket.emit("user:connected", userList(context));
    });
    on("admin:getSessions", async () => {
      if (!requireAdmin(context)) return;
      try {
        const result = await adminService.listAdminSessions();
        socket.emit("admin:sessions", result);
      } catch (error) {
        socket.emit("admin:sessions", { sessions: [], error: error instanceof Error ? error.message : "error" });
      }
    });
    on("admin:markUserAsViewed", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      socket.emit("admin:userViewed", { uuid: text(payload.uuid), userId: text(payload.userId || payload.uuid) });
    });
    on("admin:getChatHistory", async (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId);
      const history = await chatPayloadFor(prisma, { ...payload, uuid, userId: uuid });
      socket.emit("chat:history", history.messages);
    });
    on("admin:updateFormSubmission", async (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const formId = text(payload.formId || payload.id);
      const update = record(payload.update);
      try {
        if (!formId) throw new Error("formId required");
        const result = await adminService.updateFormSubmission(
          formId,
          {
            formData: update,
            step: text(update.step) || undefined
          },
          adminIdOf(context)
        );
        socket.emit("admin:updateFormSubmission:success", { formId, update, action: payload.action, actionType: payload.actionType });
        broadcastAdmins(context, "form:submission", { ...result.form, update });
      } catch (error) {
        socket.emit("admin:updateFormSubmission:error", {
          formId,
          error: error instanceof Error ? error.message : "error"
        });
      }
    });

    const visitorAction = (action: "archive" | "unarchive" | "block" | "unblock") => async (rawPayload: unknown) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      try {
        const visitorId = await findVisitorId(prisma, payload);
        if (!visitorId) throw new Error("visitor not found");
        await adminService.updateVisitor(visitorId, action, adminIdOf(context));
        const successEvent = action === "block" ? "admin:blockUser:success" : action === "unblock" ? "admin:unblockUser:success" : "admin:blockUser:success";
        socket.emit(successEvent, { userId: visitorId, uuid: text(payload.uuid || visitorId) });
        if (action === "block") {
          broadcastAdmins(context, "admin:userBlocked", { userId: visitorId, uuid: text(payload.uuid || visitorId) });
          const blocked = { message: "تم حظر حسابك من الوصول إلى هذا الموقع" };
          emitToUser(context, visitorId, "user:blocked", blocked);
          emitToUser(context, text(payload.uuid), "user:blocked", blocked);
          for (const user of [...connectedUsers.values()]) {
            if (user.uuid !== visitorId && user.userId !== visitorId) continue;
            const target = io.sockets.sockets.get(user.socketId);
            target?.emit("user:blocked", blocked);
            target?.disconnect(true);
            connectedUsers.delete(user.socketId);
          }
        } else if (action === "archive") {
          broadcastAdmins(context, "admin:userArchived", { userId: visitorId, uuid: text(payload.uuid || visitorId) });
        } else if (action === "unarchive") {
          broadcastAdmins(context, "admin:userUnarchived", { userId: visitorId, uuid: text(payload.uuid || visitorId) });
        }
        broadcastAdmins(context, "user:statusUpdate", { userId: visitorId, uuid: text(payload.uuid || visitorId), status: action });
      } catch (error) {
        const event = action === "block" ? "admin:blockUser:error" : action === "unarchive" ? "admin:unarchiveUser:error" : "admin:blockUser:error";
        socket.emit(event, { error: error instanceof Error ? error.message : "error" });
      }
    };
    on("admin:archiveUser", visitorAction("archive"));
    on("admin:unarchiveUser", visitorAction("unarchive"));
    on("admin:blockUser", visitorAction("block"));
    on("admin:unblockUser", visitorAction("unblock"));

    on("admin:redirectUser", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId);
      const outgoing = { ...payload, userId: text(payload.userId || uuid), uuid, page: text(payload.page), pageName: text(payload.pageName) };
      emitToUser(context, uuid, "admin:redirect", outgoing);
      emitToUser(context, uuid, "user:redirect", outgoing);
      socket.emit("admin:redirectUser:success", outgoing);
    });
    on("admin:reportUser", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      socket.emit("admin:reportUser:success", { ...payload });
      broadcastAdmins(context, "admin:userReported", payload);
    });
    on("admin:deleteConnectedUser", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const socketId = text(payload.socketId);
      const uuid = text(payload.uuid || payload.userId);
      const targets = new Map<string, Socket>();
      if (socketId) {
        const target = io.sockets.sockets.get(socketId);
        if (target) targets.set(target.id, target);
      }
      if (targets.size === 0 && uuid) {
        for (const user of [...connectedUsers.values()]) {
          if (user.uuid !== uuid && user.userId !== uuid) continue;
          const target = io.sockets.sockets.get(user.socketId);
          if (target) targets.set(target.id, target);
        }
      }
      for (const target of targets.values()) {
        connectedUsers.delete(target.id);
        target.emit("user:blocked", { message: "تم إنهاء الجلسة" });
        target.disconnect(true);
      }
      socket.emit("admin:deleteConnectedUser:success", { socketId, uuid, userId: text(payload.userId || payload.uuid) });
      socket.emit("admin:userUnviewed", { uuid, userId: text(payload.userId || payload.uuid) });
      broadcastAdmins(context, "user:connected", userList(context));
    });
    on("admin:deleteUserSession", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId);
      for (const user of [...connectedUsers.values()]) {
        if (user.uuid !== uuid && user.userId !== uuid) continue;
        const target = io.sockets.sockets.get(user.socketId);
        target?.emit("user:blocked", { message: "تم إنهاء الجلسة" });
        target?.disconnect(true);
        connectedUsers.delete(user.socketId);
      }
      socket.emit("admin:deleteConnectedUser:success", payload);
      broadcastAdmins(context, "user:connected", userList(context));
    });
    on("admin:deleteMultipleUserSessions", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const userIds = Array.isArray(payload.userIds) ? payload.userIds : [];
      for (const item of userIds) {
        const targetId = text(record(item).uuid || record(item).userId || item);
        for (const user of [...connectedUsers.values()]) {
          if (user.uuid !== targetId && user.userId !== targetId) continue;
          const target = io.sockets.sockets.get(user.socketId);
          target?.emit("user:blocked", { message: "تم إنهاء الجلسة" });
          target?.disconnect(true);
          connectedUsers.delete(user.socketId);
        }
      }
      socket.emit("admin:deleteMultipleUserSessions:success", { userIds });
      broadcastAdmins(context, "user:connected", userList(context));
    });
    on("admin:clearAllData", async () => {
      if (!requireAdmin(context)) return;
      if (context.adminIdentity?.role !== "SUPERADMIN") {
        socket.emit("admin:clearAllData:error", { error: "permission_denied" });
        return;
      }
      try {
        await prisma.$transaction([
          prisma.message.deleteMany(),
          prisma.chatThread.deleteMany(),
          prisma.formSubmission.deleteMany(),
          prisma.visitorSession.deleteMany(),
          prisma.policy.deleteMany(),
          prisma.paymentAttempt.deleteMany(),
          prisma.application.deleteMany(),
          prisma.quoteOffer.deleteMany(),
          prisma.quoteRequest.deleteMany(),
          prisma.visitor.deleteMany()
        ]);
        socket.emit("admin:clearAllData:success", { ok: true });
        broadcastAdmins(context, "user:connected", userList(context));
      } catch (error) {
        socket.emit("admin:clearAllData:error", { error: error instanceof Error ? error.message : "error" });
      }
    });
    on("admin:getLabSpStates", () => {
      if (!requireAdmin(context)) return;
      const states = [...labSpStates.values()];
      socket.emit("admin:labSpStates", { states, snapshots: states });
    });
    on("admin:labSpUpdate", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId);
      if (!uuid) return;
      const state = { ...(labSpStates.get(uuid) ?? {}), ...payload, uuid, updatedAt: new Date().toISOString() };
      labSpStates.set(uuid, state);
      broadcastAdmins(context, "admin:labSpUpdate", state);
      emitToUser(context, uuid, "naflogin:labState", { ...payload, uuid, state });
    });
    on("admin:labSpCommand", (rawPayload) => {
      if (!requireAdmin(context)) return;
      try {
        const payload = record(rawPayload);
        const uuid = text(payload.uuid);
        const action = text(payload.action);
        if (!uuid || !action) throw new Error("uuid and action are required");
        const state = { ...(labSpStates.get(uuid) ?? {}), ...payload, uuid, action, updatedAt: new Date().toISOString() };
        labSpStates.set(uuid, state);
        socket.emit("admin:labSpCommand:success", { uuid, action, state });
        broadcastAdmins(context, "admin:labSpUpdate", state);
        const states = [...labSpStates.values()];
        broadcastAdmins(context, "admin:labSpStates", { states, snapshots: states });
        emitToUser(context, uuid, "naflogin:labState", { ...payload, uuid, action, state });
      } catch (error) {
        socket.emit("admin:labSpCommand:error", {
          error: error instanceof Error ? error.message : "error",
          ...record(rawPayload)
        });
      }
    });

    socket.on("disconnect", () => {
      const current = connectedUsers.get(socket.id);
      if (current) {
        connectedUsers.delete(socket.id);
        broadcastAdmins(context, "user:connected", userList(context));
        broadcastAdmins(context, "user:statusUpdate", { ...current, status: "offline" });
        pushLiveUpdate(context, { type: "disconnect", userId: current.userId, uuid: current.uuid });
      }
    });
  });

  return io;
}

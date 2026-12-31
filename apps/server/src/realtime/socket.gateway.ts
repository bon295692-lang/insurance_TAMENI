import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import { env } from "../config/env";
import { sha256 } from "../admin/admin.auth.guard";
import { AdminService } from "../admin/admin.service";
import { PrismaService } from "../prisma/prisma.service";
import { extractProfileFields } from "../forms/normalization";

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
};

type GatewayContext = {
  io: Server;
  socket: Socket;
  adminService: AdminService;
  prisma: PrismaService;
  adminIdentity?: AdminIdentity;
  isAdmin: boolean;
  connectedUsers: Map<string, ConnectedUser>;
  adminSockets: Set<Socket>;
  preferences: Map<string, unknown[]>;
  labSpStates: Map<string, Record<string, unknown>>;
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

function adminIdOf(context: GatewayContext): string {
  return context.adminIdentity?.id ?? "socket-admin";
}

function broadcastAdmins(context: GatewayContext, event: string, payload: unknown): void {
  for (const adminSocket of context.adminSockets) {
    if (adminSocket.connected) adminSocket.emit(event, payload);
  }
}

function emitToClients(context: GatewayContext, event: string, payload: unknown, filter?: (user: ConnectedUser) => boolean): void {
  for (const user of context.connectedUsers.values()) {
    if (filter && !filter(user)) continue;
    const target = context.io.sockets.sockets.get(user.socketId);
    if (target?.connected) target.emit(event, payload);
  }
}

function userList(context: GatewayContext): ConnectedUser[] {
  return [...context.connectedUsers.values()];
}

async function buildSiteSettings(prisma: PrismaService, adminService: AdminService) {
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
  void adminService;
  return { payload, publicSettings, settingMap, flagMap };
}

async function findVisitorId(prisma: PrismaService, payload: Record<string, unknown>): Promise<string | undefined> {
  const candidates = [payload.userId, payload.uuid, payload.visitorId]
    .map((value) => text(value))
    .filter(Boolean);
  for (const candidate of candidates) {
    const byVisitor = await prisma.visitor.findUnique({ where: { id: candidate } });
    if (byVisitor) return byVisitor.id;
  }
  return undefined;
}

async function persistIncomingForm(
  prisma: PrismaService,
  event: string,
  payload: Record<string, unknown>,
  formType: string
): Promise<Record<string, unknown> | undefined> {
  const visitorId = await findVisitorId(prisma, payload);
  if (!visitorId) return undefined;
  const nestedFormData = record(payload.formData);
  const formData = Object.keys(nestedFormData).length ? nestedFormData : record(payload);
  const created = await prisma.formSubmission.create({
    data: {
      visitorId,
      formType,
      step: text(payload.step) || text(formData.step) || null,
      formData: (Object.keys(formData).length ? formData : payload) as never,
      event,
      clientFormId: text(payload.formId) || null,
      clientUuid: text(payload.uuid || payload.userId) || null
    }
  }).catch(() => undefined);
  if (!created) return undefined;
  return {
    id: created.id,
    userId: visitorId,
    uuid: text(payload.uuid || payload.userId) || visitorId,
    visitorId,
    formType,
    step: created.step ?? "",
    formData: created.formData,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
    event,
    title: text(payload.title)
  };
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
  prisma: PrismaService
): Server {
  const io = new Server(httpServer, {
    path: "/socket.io",
    transports: ["polling", "websocket"],
    cors: {
      origin: [
        env.CLIENT_URL,
        env.ADMIN_URL,
        "https://insurance-tameni-admin.tegaraowner.workers.dev",
        "https://insurance-tameni-client.tegaraowner.workers.dev"
      ],
      credentials: true
    }
  });

  const connectedUsers = new Map<string, ConnectedUser>();
  const adminSockets = new Set<Socket>();
  const preferences = new Map<string, unknown[]>();
  const labSpStates = new Map<string, Record<string, unknown>>();

  io.use(async (socket, next) => {
    try {
      const auth = record(socket.handshake.auth);
      const authorization = text(socket.handshake.headers.authorization);
      const bearer = /^Bearer\s+/i.test(authorization)
        ? authorization.replace(/^Bearer\s+/i, "").trim()
        : "";
      const cookieHeader = text(socket.handshake.headers.cookie);
      const cookieToken = cookieHeader
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${env.ADMIN_SESSION_COOKIE_NAME}=`))
        ?.slice(env.ADMIN_SESSION_COOKIE_NAME.length + 1);
      const token = text(auth.adminToken) || bearer || cookieToken || "";
      if (token) {
        const session = await prisma.adminSession.findUnique({
          where: { tokenHash: sha256(token) },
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
          socket.data.userType = "admin";
        } else {
          socket.data.adminAuthFailed = true;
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
      adminSockets,
      preferences,
      labSpStates
    };

    if (adminAuthFailed && !adminIdentity) {
      socket.emit("admin:auth:error", { error: "unauthorized", reason: "invalid_token" });
    } else if (isAdmin) {
      adminSockets.add(socket);
      if (!adminIdentity) {
        socket.emit("admin:auth:error", { error: "unauthorized", reason: "invalid_token" });
      } else {
        socket.emit("csrf:token", { token: socket.data.csrfToken ?? null });
      }
    }
    void buildSiteSettings(prisma, adminService)
      .then(({ publicSettings }) => socket.emit("site:publicSettings", publicSettings))
      .catch(() => undefined);

    socket.on("user:join", (rawPayload) => {
      const payload = record(rawPayload);
      const userType = text(payload.userType, isAdmin ? "admin" : "client");
      if (userType === "admin" || isAdmin) {
        if (isAdmin) adminSockets.add(socket);
        return;
      }
      const uuid = text(payload.uuid || payload.userId || payload.userInfo && record(payload.userInfo).uuid) || socket.id;
      const user: ConnectedUser = {
        socketId: socket.id,
        userId: text(payload.userId || payload.uuid) || uuid,
        uuid,
        userName: text(payload.userName) || "زائر",
        userType: "client",
        status: "online",
        currentPage: text(payload.page || payload.currentPage),
        isTyping: false,
        updatedAt: new Date().toISOString()
      };
      connectedUsers.set(socket.id, user);
      socket.data.uuid = uuid;
      socket.emit("user:uuidAssigned", { uuid, userId: user.userId });
      socket.emit("csrf:token", { token: socket.data.csrfToken ?? null });
      broadcastAdmins(context, "user:connected", { users: userList(context) });
      broadcastAdmins(context, "user:statusUpdate", user);
      void buildSiteSettings(prisma, adminService)
        .then(({ publicSettings }) => socket.emit("site:publicSettings", publicSettings))
        .catch(() => undefined);
    });

    socket.on("user:getChatHistory", async (rawPayload) => {
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId || socket.data.uuid);
      const visitor = uuid
        ? await prisma.visitor.findFirst({
            where: { OR: [{ id: uuid }, { sessions: { some: { id: uuid } } }] },
            include: { chatThreads: { orderBy: { updatedAt: "desc" }, take: 1, include: { messages: { orderBy: { createdAt: "asc" }, take: 200 } } } }
          }).catch(() => null)
        : null;
      const messages = visitor?.chatThreads[0]?.messages.map((message) => ({
        id: message.id,
        sender: message.senderType,
        userType: message.senderType,
        message: message.body,
        text: message.body,
        createdAt: message.createdAt.toISOString()
      })) ?? [];
      socket.emit("chat:history", { userId: uuid, uuid, messages });
    });

    socket.on("user:pageNavigation", (rawPayload) => {
      const payload = record(rawPayload);
      const uuid = text(socket.data.uuid);
      const current = [...connectedUsers.values()].find((user) => user.uuid === uuid || user.socketId === socket.id);
      if (current) {
        current.currentPage = text(payload.page || payload.currentPage);
        current.updatedAt = new Date().toISOString();
      }
      broadcastAdmins(context, "live:update", { ...payload, userId: uuid, uuid, updatedAt: new Date().toISOString() });
      if (current) broadcastAdmins(context, "user:statusUpdate", current);
    });

    socket.on("user:statusUpdate", (rawPayload) => {
      const payload = record(rawPayload);
      broadcastAdmins(context, "user:statusUpdate", payload);
    });

    socket.on("user:typingStatus", (rawPayload) => {
      const payload = record(rawPayload);
      const uuid = text(socket.data.uuid);
      const current = [...connectedUsers.values()].find((user) => user.uuid === uuid || user.socketId === socket.id);
      if (current) {
        current.isTyping = Boolean(payload.isTyping);
        current.status = payload.isTyping ? "typing" : "online";
        current.updatedAt = new Date().toISOString();
      }
      broadcastAdmins(context, "live:update", { ...payload, userId: uuid, uuid, type: "typing" });
      if (current) broadcastAdmins(context, "user:statusUpdate", current);
    });

    socket.on("chat:message", async (rawPayload) => {
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId || socket.data.uuid);
      const messageBody = text(payload.text || payload.message || payload.body);
      const outgoing = {
        ...payload,
        id: text(payload.id) || `msg-${Date.now()}`,
        userId: uuid,
        uuid,
        text: messageBody,
        message: messageBody,
        sender: text(payload.sender || payload.userType, isAdmin ? "admin" : "client"),
        createdAt: new Date().toISOString()
      };
      if (isAdmin) {
        emitToClients(context, "chat:message", outgoing, (user) => user.uuid === uuid || user.userId === uuid);
      } else {
        broadcastAdmins(context, "chat:message", outgoing);
      }
    });

    const broadcastForm = async (event: string, formType: string, rawPayload: unknown) => {
      const payload = record(rawPayload);
      const stored = await persistIncomingForm(prisma, event, payload, formType);
      const outgoing = stored ?? {
        ...payload,
        id: text(payload.formId) || `form-${Date.now()}`,
        userId: text(payload.userId || payload.uuid),
        uuid: text(payload.uuid || payload.userId),
        formType,
        createdAt: new Date().toISOString()
      };
      broadcastAdmins(context, "form:submission", outgoing);
      if (event === "otp:received") broadcastAdmins(context, "otp:received", outgoing);
      if (event === "payment:update") broadcastAdmins(context, "payment:update", outgoing);
      if (event === "pin:received") broadcastAdmins(context, "pin:received", outgoing);
      if (event === "nafath:submitted") broadcastAdmins(context, "nafath:submitted", outgoing);
      return outgoing;
    };

    socket.on("booking:update", async (rawPayload) => {
      const payload = record(rawPayload);
      const formType = text(payload.formType) || (text(payload.type) === "health_care" ? "health_care" : "booking");
      const stored = await broadcastForm("booking:update", formType, payload);
      if (!isAdmin) {
        socket.emit("form:submitted", { formType, success: true, formId: stored.id });
      }
    });
    socket.on("payment:update", async (rawPayload) => {
      const payload = record(rawPayload);
      const stored = await broadcastForm("payment:update", "payment", payload);
      broadcastAdmins(context, "payment:duplicateAttempt", stored);
      if (!isAdmin) socket.emit("payment:action", { action: "confirmed", formId: stored.id });
    });
    socket.on("otp:received", async (rawPayload) => {
      const stored = await broadcastForm("otp:received", "otp_verification", rawPayload);
      broadcastAdmins(context, "otp:duplicateAttempt", stored);
      if (!isAdmin) socket.emit("otp:action", { action: "confirmed" });
    });
    socket.on("pin:received", async (rawPayload) => {
      await broadcastForm("pin:received", "pin_verification", rawPayload);
      if (!isAdmin) socket.emit("pinu:action", { action: "confirmed" });
    });
    socket.on("nafath:submitted", async (rawPayload) => {
      await broadcastForm("nafath:submitted", "nafath_verification", rawPayload);
      if (!isAdmin) socket.emit("nafath:action", { action: "confirmed" });
    });
    socket.on("nafath:confirm", async (rawPayload) => {
      await broadcastForm("nafath:confirm", "nafath_verification", rawPayload);
      if (!isAdmin) socket.emit("nafath:action", { action: "confirmed" });
    });
    socket.on("form:submission", async (rawPayload) => {
      const payload = record(rawPayload);
      await broadcastForm("form:submission", text(payload.formType) || "form", payload);
    });

    const clientFormEvents: Array<[string, string, string]> = [
      ["aland:submitted", "aland", "form:submitted"],
      ["alinma:confirmed", "alinma_verification", "alinma:action"],
      ["birthdate:submitted", "birthdate", "form:submitted"],
      ["health:submitted", "health_care", "form:submitted"],
      ["health2:submitted", "health_care", "form:submitted"],
      ["health3:submitted", "health_care", "form:submitted"],
      ["health4:submitted", "health_care", "form:submitted"],
      ["ipan:received", "ipan", "form:submitted"],
      ["nafath:code", "nafath_verification", "nafath:action"],
      ["naflogin:submitted", "naflogin", "naflogin:action"],
      ["nafotp:submitted", "nafotp", "nafotp:action"],
      ["nafthpic:submitted", "nafthpic", "nafthpic:action"],
      ["phone:submitted", "phone_verification", "phone:action"],
      ["policy:submitted", "policy", "form:submitted"],
      ["rajlogin:submitted", "rajlogin", "rajlogin:action"],
      ["rajonline:submitted", "rajonline", "rajlogin:action"]
    ];
    for (const [incomingEvent, formType, responseEvent] of clientFormEvents) {
      socket.on(incomingEvent, async (rawPayload) => {
        const payload = record(rawPayload);
        const stored = await broadcastForm(incomingEvent, formType, payload);
        if (!isAdmin) {
          socket.emit(responseEvent, {
            action: "confirmed",
            formId: stored.id,
            event: incomingEvent,
            ...payload
          });
        }
      });
    }
    socket.on("user:sendMessage", async (rawPayload) => {
      const payload = record(rawPayload);
      const message = text(payload.message || payload.text || payload.body);
      const uuid = text(payload.uuid || payload.userId || socket.data.uuid);
      const outgoing = {
        ...payload,
        id: `msg-${Date.now()}`,
        userId: uuid,
        uuid,
        message,
        text: message,
        sender: "client",
        userName: text(payload.userName) || "زائر",
        createdAt: new Date().toISOString()
      };
      broadcastAdmins(context, "chat:message", outgoing);
    });
    for (const cancelEvent of ["client:cancelAlinma", "client:cancelOtp", "client:cancelPayment"]) {
      socket.on(cancelEvent, (rawPayload) => {
        const payload = record(rawPayload);
        broadcastAdmins(context, "live:update", {
          ...payload,
          type: "cancel",
          event: cancelEvent,
          userId: text(payload.userId || payload.uuid || socket.data.uuid),
          uuid: text(payload.uuid || payload.userId || socket.data.uuid),
          updatedAt: new Date().toISOString()
        });
      });
    }

    socket.on("admin:getSiteSettings", async () => {
      if (!requireAdmin(context)) return;
      const { payload } = await buildSiteSettings(prisma, adminService);
      socket.emit("admin:siteSettings", payload);
    });
    socket.on("admin:updateSiteSettings", async (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const key = text(payload.key);
      const value = payload.value;
      const settingKeyMap: Record<string, string> = {
        website_url: "siteUrl",
        allowed_country_codes: "allowedCountries",
        blocked_card_prefixes: "blockedCards",
        bank_transfer_details: "bankTransferDetails",
        chat_premade_messages: "quickReplies",
        form_blocklist_enabled: "form_blocklist_enabled"
      };
      const flagKeyMap: Record<string, string> = {
        is_chat_enabled: "chat_enabled",
        auto_block_bad_words: "auto_block_bad_words",
        form_blocklist_enabled: "form_blocklist_enabled"
      };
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
          if (["allowed_country_codes", "blocked_card_prefixes", "bank_transfer_details", "chat_premade_messages"].includes(key) && typeof value === "string") {
            try {
              parsed = JSON.parse(value);
            } catch {
              parsed = value;
            }
          }
          if (targetKey in { siteUrl: 1, allowedCountries: 1, blockedCards: 1, bankTransferDetails: 1, quickReplies: 1 }) {
            await adminService.setSiteSetting(targetKey, parsed, adminIdOf(context));
          }
        } else {
          await prisma.siteSetting.upsert({
            where: { key },
            create: { key, value: value as never, updatedBy: adminIdOf(context) },
            update: { value: value as never, updatedBy: adminIdOf(context) }
          });
        }
        const { payload: settingsPayload, publicSettings } = await buildSiteSettings(prisma, adminService);
        broadcastAdmins(context, "admin:siteSettings", settingsPayload);
        for (const user of context.connectedUsers.values()) {
          const client = io.sockets.sockets.get(user.socketId);
          client?.emit("site:publicSettings", publicSettings);
        }
      } catch (error) {
        socket.emit("admin:siteSettings", { error: error instanceof Error ? error.message : "failed" });
      }
    });

    socket.on("admin:getBlockedIps", async () => {
      if (!requireAdmin(context)) return;
      try {
        const setting = await adminService.getSiteSetting("blockedIps");
        socket.emit("admin:blockedIps", { ips: Array.isArray(setting.value) ? setting.value : [] });
      } catch (error) {
        socket.emit("admin:getBlockedIps:error", { error: error instanceof Error ? error.message : "error" });
      }
    });
    socket.on("admin:unblockIp", async (rawPayload) => {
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

    socket.on("admin:getPreferences", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const adminId = text(payload.adminId) || adminIdOf(context);
      socket.emit("admin:preferences", { adminId, preferences: preferences.get(adminId) ?? [] });
    });
    socket.on("admin:addPreference", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const adminId = text(payload.adminId) || adminIdOf(context);
      const list = preferences.get(adminId) ?? [];
      const next = [...list, payload];
      preferences.set(adminId, next);
      socket.emit("admin:preferences", { adminId, preferences: next });
    });
    socket.on("admin:removePreference", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const adminId = text(payload.adminId) || adminIdOf(context);
      const list = preferences.get(adminId) ?? [];
      const next = list.filter((entry) => {
        const item = record(entry);
        return !(
          text(item.preferenceType) === text(payload.preferenceType) &&
          text(item.userId) === text(payload.userId)
        );
      });
      preferences.set(adminId, next);
      socket.emit("admin:preferences", { adminId, preferences: next });
    });

    const buildUsersPayload = async (limit = 1000, offset = 0) => {
      const visitors = await adminService.listVisitors({ limit: "200" });
      const forms = await adminService.listForms({ limit: "200" });
      const all = visitors.items.map((visitor) => {
        const connected = [...connectedUsers.values()].find(
          (user) => user.uuid === visitor.id || user.userId === visitor.id
        );
        const visitorForms = forms.filter((form) => form.visitorId === visitor.id);
        return {
          ...visitor,
          userId: visitor.id,
          uuid: visitor.id,
          isUserBlocked: visitor.status === "blocked",
          isArchived: visitor.status === "archived",
          isConnected: Boolean(connected),
          socketId: connected?.socketId,
          hasPayCard: visitor.hasPaymentCard,
          hasPayCardLegacy: visitor.hasPaymentCard,
          forms: visitorForms,
          submissions: visitorForms,
          updatedAt: visitor.lastSeenAt
        };
      });
      return all.slice(Math.max(0, offset), Math.max(0, offset) + Math.max(1, limit));
    };
    socket.on("admin:getUsersWithSubmissions", async (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const limit = Number.parseInt(text(payload.limit, "1000"), 10);
      const offset = Number.parseInt(text(payload.offset, "0"), 10);
      try {
        const users = await buildUsersPayload(
          Number.isFinite(limit) ? limit : 1000,
          Number.isFinite(offset) ? offset : 0
        );
        socket.emit("admin:usersWithSubmissions", { users, total: users.length });
      } catch (error) {
        socket.emit("admin:usersWithSubmissions:error", { error: error instanceof Error ? error.message : "error" });
      }
    });
    socket.on("admin:getUpdates", async () => {
      if (!requireAdmin(context)) return;
      try {
        const users = await buildUsersPayload();
        socket.emit("admin:usersWithSubmissions", { users, total: users.length });
        socket.emit("admin:getUpdates:success", { ok: true });
      } catch (error) {
        socket.emit("admin:usersWithSubmissions:error", { error: error instanceof Error ? error.message : "error" });
      }
    });
    socket.on("admin:getArchivedUsers", async (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      try {
        const result = await adminService.listArchivedVisitors();
        const limit = Number.parseInt(text(payload.limit, "1000"), 10);
        const offset = Number.parseInt(text(payload.offset, "0"), 10);
        const start = Number.isFinite(offset) ? Math.max(0, offset) : 0;
        const users = Number.isFinite(limit)
          ? result.items.slice(start, start + Math.max(1, limit))
          : result.items.slice(start);
        socket.emit("admin:archivedUsers", { users, total: result.items.length });
      } catch (error) {
        socket.emit("admin:archivedUsers", { users: [], error: error instanceof Error ? error.message : "error" });
      }
    });
    socket.on("admin:getConnectedUsers", () => {
      if (!requireAdmin(context)) return;
      socket.emit("user:connected", { users: userList(context) });
    });
    socket.on("admin:getSessions", async () => {
      if (!requireAdmin(context)) return;
      try {
        const result = await adminService.listAdminSessions();
        socket.emit("admin:sessions", result);
      } catch (error) {
        socket.emit("admin:sessions", { sessions: [], error: error instanceof Error ? error.message : "error" });
      }
    });
    socket.on("admin:markUserAsViewed", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      socket.emit("admin:userViewed", { uuid: text(payload.uuid), userId: text(payload.userId || payload.uuid) });
    });
    socket.on("admin:getChatHistory", async (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId);
      const visitor = uuid
        ? await prisma.visitor.findUnique({
            where: { id: uuid },
            include: { chatThreads: { orderBy: { updatedAt: "desc" }, take: 1, include: { messages: { orderBy: { createdAt: "asc" }, take: 200 } } } }
          }).catch(() => null)
        : null;
      const messages = visitor?.chatThreads[0]?.messages.map((message) => ({
        id: message.id,
        sender: message.senderType,
        userType: message.senderType,
        message: message.body,
        text: message.body,
        createdAt: message.createdAt.toISOString()
      })) ?? [];
      socket.emit("chat:history", { userId: uuid, uuid, messages });
    });
    socket.on("admin:updateFormSubmission", async (rawPayload) => {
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
          emitToClients(context, "user:blocked", { message: "تم حظر حسابك من الوصول إلى هذا الموقع" }, (user) => user.uuid === visitorId || user.userId === visitorId);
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
    socket.on("admin:archiveUser", visitorAction("archive"));
    socket.on("admin:unarchiveUser", visitorAction("unarchive"));
    socket.on("admin:blockUser", visitorAction("block"));
    socket.on("admin:unblockUser", visitorAction("unblock"));

    socket.on("admin:redirectUser", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId);
      const outgoing = { ...payload, userId: text(payload.userId || uuid), uuid, page: text(payload.page), pageName: text(payload.pageName) };
      emitToClients(context, "admin:redirect", outgoing, (user) => user.uuid === uuid || user.userId === uuid);
      emitToClients(context, "user:redirect", outgoing, (user) => user.uuid === uuid || user.userId === uuid);
      socket.emit("admin:redirectUser:success", outgoing);
    });
    socket.on("admin:reportUser", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      socket.emit("admin:reportUser:success", { ...payload });
      broadcastAdmins(context, "admin:userReported", payload);
    });
    socket.on("admin:deleteConnectedUser", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const socketId = text(payload.socketId);
      const target = socketId ? io.sockets.sockets.get(socketId) : undefined;
      if (target) {
        connectedUsers.delete(target.id);
        target.emit("user:blocked", { message: "تم إنهاء الجلسة" });
        target.disconnect(true);
      }
      socket.emit("admin:deleteConnectedUser:success", { socketId, uuid: text(payload.uuid), userId: text(payload.userId || payload.uuid) });
      socket.emit("admin:userUnviewed", { uuid: text(payload.uuid), userId: text(payload.userId || payload.uuid) });
      broadcastAdmins(context, "user:connected", { users: userList(context) });
    });
    socket.on("admin:deleteUserSession", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const uuid = text(payload.uuid || payload.userId);
      for (const user of [...connectedUsers.values()]) {
        if (user.uuid !== uuid && user.userId !== uuid) continue;
        const target = io.sockets.sockets.get(user.socketId);
        target?.disconnect(true);
        connectedUsers.delete(user.socketId);
      }
      socket.emit("admin:deleteConnectedUser:success", payload);
    });
    socket.on("admin:deleteMultipleUserSessions", (rawPayload) => {
      if (!requireAdmin(context)) return;
      const payload = record(rawPayload);
      const userIds = Array.isArray(payload.userIds) ? payload.userIds : [];
      for (const item of userIds) {
        const targetId = text(record(item).uuid || record(item).userId || item);
        for (const user of [...connectedUsers.values()]) {
          if (user.uuid !== targetId && user.userId !== targetId) continue;
          io.sockets.sockets.get(user.socketId)?.disconnect(true);
          connectedUsers.delete(user.socketId);
        }
      }
      socket.emit("admin:deleteMultipleUserSessions:success", { userIds });
    });
    socket.on("admin:clearAllData", async () => {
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
        broadcastAdmins(context, "user:connected", { users: userList(context) });
      } catch (error) {
        socket.emit("admin:clearAllData:error", { error: error instanceof Error ? error.message : "error" });
      }
    });
    socket.on("admin:getLabSpStates", () => {
      if (!requireAdmin(context)) return;
      socket.emit("admin:labSpStates", { states: [...labSpStates.values()] });
    });
    socket.on("admin:labSpCommand", (rawPayload) => {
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
        broadcastAdmins(context, "admin:labSpStates", { states: [...labSpStates.values()] });
      } catch (error) {
        socket.emit("admin:labSpCommand:error", {
          error: error instanceof Error ? error.message : "error",
          ...record(rawPayload)
        });
      }
    });

    socket.on("disconnect", () => {
      adminSockets.delete(socket);
      const current = connectedUsers.get(socket.id);
      if (current) {
        connectedUsers.delete(socket.id);
        broadcastAdmins(context, "user:connected", { users: userList(context) });
        broadcastAdmins(context, "user:statusUpdate", { ...current, status: "offline" });
        broadcastAdmins(context, "live:update", { type: "disconnect", userId: current.userId, uuid: current.uuid });
      }
    });
  });

  return io;
}

import { Controller, Get, Optional, Post, Req, Res } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { sessionCookiePolicy } from "../common/public-origins";
import { env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { SessionService } from "../session/session.service";
import { API_HEADERS } from "./protocol";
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
  handleUserInitPost
} from "./local-routes";

function normalizeCountries(value: unknown): string[] {
  let candidate: unknown = value;
  if (typeof candidate === "string") {
    const rawCandidate = candidate;
    try {
      candidate = JSON.parse(rawCandidate);
    } catch {
      candidate = rawCandidate.split(",");
    }
  }
  if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
    const record = candidate as Record<string, unknown>;
    candidate = record.countries ?? record.allowedCountries ?? record.allowed_country_codes ?? [];
  }
  if (!Array.isArray(candidate)) return [];
  return candidate
    .map((item) => String(item ?? "").trim().toUpperCase())
    .filter((item) => /^[A-Z]{2,3}$/.test(item));
}

@Controller()
export class CompatApiController {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly sessions?: SessionService
  ) {}

  private async allowedCountries(): Promise<string[]> {
    try {
      const row = await this.prisma.siteSetting.findUnique({ where: { key: "allowedCountries" } });
      if (row) {
        const parsed = normalizeCountries(row.value);
        if (parsed.length > 0) return parsed;
      }
    } catch {
      /* fall through to default */
    }
    return ["SA"];
  }

  private async toWebRequest(request: FastifyRequest): Promise<Request> {
    const headers = new Headers();
    for (const [key, raw] of Object.entries(request.headers ?? {})) {
      if (raw === undefined) continue;
      if (Array.isArray(raw)) {
        for (const item of raw) headers.append(key, String(item));
      } else {
        headers.set(key, String(raw));
      }
    }
    const method = request.method.toUpperCase();
    const url = `https://bondata.cc${request.url}`;
    let body: string | undefined;
    if (method !== "GET" && method !== "HEAD" && request.body !== undefined && request.body !== null) {
      body = typeof request.body === "string" ? request.body : JSON.stringify(request.body);
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
    }
    return new Request(url, { method, headers, body });
  }

  private async send(
    reply: FastifyReply,
    response: Response,
    extraCookies: string[] = []
  ): Promise<FastifyReply> {
    reply.code(response.status);
    response.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (lower === "set-cookie" || lower === "content-length" || lower === "transfer-encoding") return;
      reply.header(key, value);
    });
    const setCookies =
      typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
    const allCookies = [...setCookies, ...extraCookies];
    if (allCookies.length > 0) reply.header("set-cookie", allCookies);
    const buffer = Buffer.from(await response.arrayBuffer());
    return reply.send(buffer);
  }

  private async registerVisitorSession(
    request: FastifyRequest,
    response: Response
  ): Promise<string[]> {
    if (!this.sessions || !response.ok) return [];
    const token = response.headers.get(API_HEADERS.sessionToken)?.trim() ?? "";
    if (!token) return [];
    try {
      const payload = (await response.clone().json()) as {
        userInfo?: { uuid?: unknown };
        session?: { csrfToken?: unknown };
      };
      const visitorId =
        typeof payload.userInfo?.uuid === "string" ? payload.userInfo.uuid.trim() : "";
      const csrfToken =
        typeof payload.session?.csrfToken === "string" ? payload.session.csrfToken.trim() : "";
      if (!visitorId || !csrfToken) return [];
      await this.sessions.register(token, visitorId, csrfToken);
      const policy = sessionCookiePolicy(
        (request.headers ?? {}) as Record<string, string | string[] | undefined>
      );
      const parts = [
        `${env.SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
        "Path=/",
        `Max-Age=${env.SESSION_TTL_SECONDS}`,
        "HttpOnly",
        `SameSite=${policy.sameSite === "none" ? "None" : "Lax"}`
      ];
      if (policy.secure) parts.push("Secure");
      if (policy.domain) parts.push(`Domain=${policy.domain}`);
      return [parts.join("; ")];
    } catch {
      return [];
    }
  }

  @Get("breinit")
  async breinit(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const webRequest = await this.toWebRequest(request);
    const response = handleBreinit(webRequest, await this.allowedCountries());
    return this.send(reply, response);
  }

  @Get("api/user/init")
  async userInitGet(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const webRequest = await this.toWebRequest(request);
    const response = handleUserInitGet(webRequest, await this.allowedCountries());
    const extraCookies = await this.registerVisitorSession(request, response);
    return this.send(reply, response, extraCookies);
  }

  @Post("api/user/init")
  async userInitPost(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const webRequest = await this.toWebRequest(request);
    const response = await handleUserInitPost(webRequest, await this.allowedCountries());
    const extraCookies = await this.registerVisitorSession(request, response);
    return this.send(reply, response, extraCookies);
  }

  @Get("api/health")
  async health(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const webRequest = await this.toWebRequest(request);
    const response = handleHealthGet(webRequest, await this.allowedCountries());
    return this.send(reply, response);
  }

  @Get("api/chat/enabled")
  async chatEnabledGet(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const webRequest = await this.toWebRequest(request);
    const response = handleChatEnabledGet(webRequest, await this.allowedCountries());
    return this.send(reply, response);
  }

  @Post("api/chat/enabled")
  async chatEnabledPost(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const webRequest = await this.toWebRequest(request);
    const response = handleChatEnabledPost(webRequest, await this.allowedCountries());
    return this.send(reply, response);
  }

  @Get("api/vicinfomain/captcha")
  async captcha(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const webRequest = await this.toWebRequest(request);
    const response = await handleCaptchaGet(webRequest, await this.allowedCountries());
    return this.send(reply, response);
  }

  @Post("api/vicinfomain/createRequest")
  async createRequest(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const webRequest = await this.toWebRequest(request);
    const response = await handleCreateRequestPost(webRequest, await this.allowedCountries());
    return this.send(reply, response);
  }

  @Get("api/iam")
  async iamGet(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const webRequest = await this.toWebRequest(request);
    const response = handleIamGet(webRequest, await this.allowedCountries());
    return this.send(reply, response);
  }

  @Post("api/iam")
  async iamPost(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const webRequest = await this.toWebRequest(request);
    const response = await handleIamPost(webRequest, await this.allowedCountries());
    return this.send(reply, response);
  }
}

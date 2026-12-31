import { Controller, Get, Post, Req, Res } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { PrismaService } from "../prisma/prisma.service";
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
  constructor(private readonly prisma: PrismaService) {}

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

  private async send(reply: FastifyReply, response: Response): Promise<FastifyReply> {
    reply.code(response.status);
    response.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (lower === "set-cookie" || lower === "content-length" || lower === "transfer-encoding") return;
      reply.header(key, value);
    });
    const setCookies =
      typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
    if (setCookies.length > 0) reply.header("set-cookie", setCookies);
    const buffer = Buffer.from(await response.arrayBuffer());
    return reply.send(buffer);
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
    return this.send(reply, response);
  }

  @Post("api/user/init")
  async userInitPost(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const webRequest = await this.toWebRequest(request);
    const response = await handleUserInitPost(webRequest, await this.allowedCountries());
    return this.send(reply, response);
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

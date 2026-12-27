import { Controller, Get, Post, Req, Res } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config/env";
import { SessionService } from "./session.service";

type CookieRequest = FastifyRequest & { cookies?: Record<string, string | undefined> };

@Controller("session")
export class SessionController {
  constructor(private readonly sessions: SessionService) {}

  @Get()
  async get(@Req() request: CookieRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    return this.resolve(request, reply);
  }

  @Post()
  async create(@Req() request: CookieRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    return this.resolve(request, reply);
  }

  private async resolve(request: CookieRequest, reply: FastifyReply) {
    const existingToken = request.cookies?.[env.SESSION_COOKIE_NAME];
    const result = await this.sessions.resolve(existingToken);

    if (result.created) {
      reply.setCookie(env.SESSION_COOKIE_NAME, result.token, {
        path: "/",
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: env.SESSION_TTL_SECONDS
      });
    }

    return { session: result.record };
  }
}

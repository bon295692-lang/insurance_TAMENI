import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { timingSafeEqual } from "node:crypto";
import type { FastifyRequest } from "fastify";
import { env } from "../config/env";
import type { SessionRecord } from "./session.store";
import { SessionService } from "./session.service";

type CookieRequest = FastifyRequest & {
  cookies?: Record<string, string | undefined>;
  visitorSession?: SessionRecord;
};

function equalTokens(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<CookieRequest>();
    const sessionToken = request.cookies?.[env.SESSION_COOKIE_NAME];
    const csrfHeader = request.headers["x-csrf-token"];

    if (!sessionToken) {
      throw new UnauthorizedException({ code: "SESSION_REQUIRED", message: "جلسة الزائر مطلوبة" });
    }
    if (typeof csrfHeader !== "string" || csrfHeader.length === 0) {
      throw new ForbiddenException({ code: "CSRF_REQUIRED", message: "رمز CSRF مطلوب" });
    }

    const session = await this.sessions.get(sessionToken);
    if (!session) {
      throw new UnauthorizedException({ code: "SESSION_EXPIRED", message: "انتهت الجلسة" });
    }
    if (!equalTokens(session.csrfToken, csrfHeader)) {
      throw new ForbiddenException({ code: "CSRF_INVALID", message: "رمز CSRF غير صالح" });
    }

    request.visitorSession = session;
    return true;
  }
}

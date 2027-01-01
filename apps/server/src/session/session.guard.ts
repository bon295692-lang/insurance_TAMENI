import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { env } from "../config/env";
import type { SessionRecord } from "./session.store";
import { SessionService } from "./session.service";

type CookieRequest = FastifyRequest & {
  cookies?: Record<string, string | undefined>;
  visitorSession?: SessionRecord;
};

/**
 * Read-only visitor session guard. Unlike CsrfGuard, GET endpoints do not
 * require a CSRF header, but still require a valid HttpOnly visitor session.
 */
@Injectable()
export class VisitorSessionGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<CookieRequest>();
    const token = request.cookies?.[env.SESSION_COOKIE_NAME];
    if (!token) {
      throw new UnauthorizedException({ code: "SESSION_REQUIRED", message: "جلسة الزائر مطلوبة" });
    }
    const session = await this.sessions.get(token);
    if (!session) {
      throw new UnauthorizedException({ code: "SESSION_EXPIRED", message: "انتهت الجلسة" });
    }
    request.visitorSession = session;
    return true;
  }
}

import { Module } from "@nestjs/common";
import { env } from "../config/env";
import { CsrfGuard } from "./csrf.guard";
import { SessionController } from "./session.controller";
import { VisitorSessionGuard } from "./session.guard";
import { SessionService, SESSION_STORE } from "./session.service";
import { MemorySessionStore, RedisSessionStore, type SessionStore } from "./session.store";

@Module({
  controllers: [SessionController],
  providers: [
    {
      provide: SESSION_STORE,
      useFactory: (): SessionStore =>
        env.SESSION_STORE === "redis" ? new RedisSessionStore(env.REDIS_URL) : new MemorySessionStore()
    },
    SessionService,
    CsrfGuard,
    VisitorSessionGuard
  ],
  exports: [SessionService, CsrfGuard, VisitorSessionGuard]
})
export class SessionModule {}

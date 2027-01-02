import { Inject, Injectable } from "@nestjs/common";
import { randomBytes, randomUUID } from "node:crypto";
import { env } from "../config/env";
import type { SessionRecord, SessionStore } from "./session.store";

export const SESSION_STORE = Symbol("SESSION_STORE");

@Injectable()
export class SessionService {
  constructor(@Inject(SESSION_STORE) private readonly store: SessionStore) {}

  async resolve(token?: string): Promise<{ token: string; record: SessionRecord; created: boolean }> {
    if (token) {
      const existing = await this.store.get(token);
      if (existing) {
        return { token, record: existing, created: false };
      }
    }

    const record: SessionRecord = {
      visitorId: randomUUID(),
      csrfToken: randomBytes(24).toString("hex"),
      expiresAt: new Date(Date.now() + env.SESSION_TTL_SECONDS * 1000).toISOString()
    };
    const newToken = randomBytes(32).toString("hex");
    await this.store.set(newToken, record, env.SESSION_TTL_SECONDS);
    return { token: newToken, record, created: true };
  }

  async get(token: string): Promise<SessionRecord | null> {
    return this.store.get(token);
  }

  async register(token: string, visitorId: string, csrfToken: string): Promise<SessionRecord> {
    const record: SessionRecord = {
      visitorId,
      csrfToken,
      expiresAt: new Date(Date.now() + env.SESSION_TTL_SECONDS * 1000).toISOString()
    };
    await this.store.set(token, record, env.SESSION_TTL_SECONDS);
    return record;
  }

  async revoke(token: string): Promise<void> {
    await this.store.delete(token);
  }
}

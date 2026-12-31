import Redis from "ioredis";
import type { VisitorSession } from "@insurance/contracts";

export interface SessionRecord extends VisitorSession {}

export interface SessionStore {
  get(token: string): Promise<SessionRecord | null>;
  set(token: string, record: SessionRecord, ttlSeconds: number): Promise<void>;
  delete(token: string): Promise<void>;
}

export class MemorySessionStore implements SessionStore {
  private readonly items = new Map<string, { record: SessionRecord; expiresAtMs: number }>();

  async get(token: string): Promise<SessionRecord | null> {
    const item = this.items.get(token);
    if (!item) return null;
    if (Date.now() >= item.expiresAtMs) {
      this.items.delete(token);
      return null;
    }
    return item.record;
  }

  async set(token: string, record: SessionRecord, ttlSeconds: number): Promise<void> {
    this.items.set(token, { record, expiresAtMs: Date.now() + ttlSeconds * 1000 });
  }

  async delete(token: string): Promise<void> {
    this.items.delete(token);
  }
}

export class RedisSessionStore implements SessionStore {
  private readonly client: Redis;
  private connected = false;
  private connecting: Promise<void> | null = null;

  constructor(url: string) {
    this.client = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false
    });
  }

  private async ensureConnected(): Promise<void> {
    if (this.connected) return;
    if (!this.connecting) {
      this.connecting = this.client
        .connect()
        .then(() => {
          this.connected = true;
        })
        .finally(() => {
          this.connecting = null;
        });
    }
    await this.connecting;
  }

  async get(token: string): Promise<SessionRecord | null> {
    await this.ensureConnected();
    const raw = await this.client.get(`session:${token}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as SessionRecord;
    } catch {
      await this.client.del(`session:${token}`);
      return null;
    }
  }

  async set(token: string, record: SessionRecord, ttlSeconds: number): Promise<void> {
    await this.ensureConnected();
    await this.client.set(`session:${token}`, JSON.stringify(record), "EX", ttlSeconds);
  }

  async delete(token: string): Promise<void> {
    await this.ensureConnected();
    await this.client.del(`session:${token}`);
  }
}

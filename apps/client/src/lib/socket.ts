import { io, type Socket } from "socket.io-client";
import type { SocketLike } from "./types";

type Handler = (payload: any) => void;

export interface SocketHistoryEntry {
  direction: "in" | "out";
  event: string;
  payload: unknown;
  at: string;
}

function configuredSocketUrl(): string | undefined {
  const configured =
    (typeof process !== "undefined" &&
      (process.env.NEXT_PUBLIC_SOCKET_URL ||
        process.env.NEXT_PUBLIC_API_URL ||
        process.env.NEXT_PUBLIC_BACKEND_URL)) ||
    "";
  const trimmed = String(configured).trim();
  return trimmed ? trimmed.replace(/\/+$/, "") : undefined;
}

function defaultSocketUrl(): string | undefined {
  const configured = configuredSocketUrl();
  if (configured) return configured;
  if (typeof window === "undefined") return undefined;
  // Same-origin `/socket.io/` is proxied by the first-party route handler to
  // the NestJS backend, matching the reference deployment topology.
  return window.location.origin;
}

/**
 * Socket.IO v4 client used by the customer app.
 *
 * The browser connects through the standard Engine.IO/Socket.IO transports
 * (`websocket` upgraded from `polling`) with the reference event contracts,
 * authentication cookies, exponential reconnection, and automatic connection
 * state recovery negotiated with the server.
 */
export class RealtimeClient implements SocketLike {
  private socket: Socket | null = null;
  private readonly fallbackId: string;
  private listeners = new Map<string, Set<Handler>>();
  private historyEntries: SocketHistoryEntry[] = [];
  private lastJoinPayload: unknown = null;
  private lastPagePayload: unknown = null;
  private url: string | undefined;
  private csrfTokenValue: string | null = null;

  constructor(options: { url?: string; autoConnect?: boolean } = {}) {
    this.fallbackId = `client-${Math.random().toString(36).slice(2, 10)}`;
    this.url = options.url ?? defaultSocketUrl();
    if (typeof window !== "undefined" && this.url && options.autoConnect !== false) {
      this.connect();
    }
  }

  get connected(): boolean {
    return Boolean(this.socket?.connected);
  }

  get id(): string {
    return this.socket?.id || this.fallbackId;
  }

  get recovered(): boolean {
    return Boolean(this.socket?.recovered);
  }

  get history(): SocketHistoryEntry[] {
    return [...this.historyEntries];
  }

  get csrfToken(): string | null {
    return this.csrfTokenValue;
  }

  withCsrfToken(payload: Record<string, unknown>): Record<string, unknown> {
    const next = { ...payload };
    if (this.csrfTokenValue) next.csrfToken = this.csrfTokenValue;
    return next;
  }

  private recordCsrfToken(payload: unknown): void {
    if (typeof payload === "string" && payload.trim()) {
      this.csrfTokenValue = payload.trim();
      return;
    }
    if (payload && typeof payload === "object") {
      const token = (payload as { token?: unknown }).token;
      if (typeof token === "string" && token.trim()) this.csrfTokenValue = token.trim();
      else if (token === null) this.csrfTokenValue = null;
    }
  }

  connect(enable = true): void {
    if (!this.url) {
      this.url = defaultSocketUrl();
      if (!this.url) return;
    }
    if (this.socket) {
      if (enable) this.socket.connect();
      return;
    }
    const socket = io(this.url, {
      path: "/socket.io",
      transports: ["polling", "websocket"],
      tryAllTransports: true,
      upgrade: true,
      reconnection: true,
      reconnectionAttempts: Number.POSITIVE_INFINITY,
      reconnectionDelay: 1_000,
      reconnectionDelayMax: 10_000,
      randomizationFactor: 0.5,
      timeout: 20_000,
      autoConnect: enable,
      forceNew: true,
      withCredentials: true
    });
    this.socket = socket;
    this.bind(socket);
  }

  disconnect(): void {
    this.socket?.disconnect();
  }

  private record(direction: "in" | "out", event: string, payload: unknown): void {
    this.historyEntries.push({ direction, event, payload, at: new Date().toISOString() });
    if (this.historyEntries.length > 200) this.historyEntries = this.historyEntries.slice(-200);
  }

  private dispatch(event: string, payload: unknown): void {
    const handlers = this.listeners.get(event);
    if (!handlers) return;
    for (const handler of Array.from(handlers)) {
      try {
        handler(payload);
      } catch (error) {
        console.error(`[RealtimeClient] handler error for ${event}`, error);
      }
    }
  }

  private bind(socket: Socket): void {
    socket.onAny((event: string, ...args: unknown[]) => {
      const payload = args.length > 1 ? args : args[0];
      this.record("in", event, payload);
      this.dispatch(event, payload);
    });
    socket.on("connect", () => {
      this.record("in", "connect", { id: socket.id, recovered: socket.recovered });
      // A reconnect or recovered session must re-enter the visitor room and
      // restore the last known navigation state, matching the reference.
      if (this.lastJoinPayload !== null) socket.emit("user:join", this.lastJoinPayload);
      if (this.lastPagePayload !== null) socket.emit("user:pageNavigation", this.lastPagePayload);
      this.dispatch("connect", { id: socket.id, recovered: socket.recovered });
    });
    socket.on("disconnect", (reason: string) => {
      this.record("in", "disconnect", { reason });
      this.dispatch("disconnect", { reason });
    });
    socket.on("connect_error", (error: Error) => {
      const payload = { error: error.message, message: error.message, type: "connect_error" };
      this.record("in", "connect_error", payload);
      this.dispatch("connect_error", payload);
      this.dispatch("error", payload);
    });
    socket.on("csrf:token", (payload: unknown) => {
      this.recordCsrfToken(payload);
    });
  }

  on(event: string, handler: Handler): void {
    const set = this.listeners.get(event) ?? new Set<Handler>();
    set.add(handler);
    this.listeners.set(event, set);
  }

  once(event: string, handler: Handler): void {
    const wrapped: Handler = (payload) => {
      this.off(event, wrapped);
      handler(payload);
    };
    this.on(event, wrapped);
  }

  off(event: string, handler?: Handler): void {
    if (!handler) {
      this.listeners.delete(event);
      return;
    }
    this.listeners.get(event)?.delete(handler);
  }

  emit(event: string, payload?: any, ack?: (response?: any) => void): void {
    this.record("out", event, payload);
    if (!this.socket) this.connect();
    if (!this.socket) return;
    if (event === "user:join") {
      this.lastJoinPayload = payload;
      if (this.socket.connected) this.socket.emit(event, payload);
      return;
    }
    if (event === "user:pageNavigation") {
      this.lastPagePayload = payload;
      if (this.socket.connected) this.socket.emit(event, payload);
      return;
    }
    // Socket.IO buffers events emitted while temporarily disconnected and
    // flushes them after the connection is re-established.
    if (typeof ack === "function") this.socket.emit(event, payload, ack);
    else this.socket.emit(event, payload);
  }

  dispose(): void {
    const socket = this.socket;
    if (socket) {
      socket.removeAllListeners();
      socket.disconnect();
    }
    this.socket = null;
    this.listeners.clear();
    this.historyEntries = [];
  }
}

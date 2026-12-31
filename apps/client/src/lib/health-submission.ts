/**
 * Health Step 1 submission transport helper.
 *
 * The customer app submits the medical form through Socket.IO
 * (`health:submitted`), matching the reference bundle. The backend persists
 * the form, broadcasts it to the admin dashboard (`form:submission`), replies
 * with `form:submitted` (`formType: "health_care"`, `success: true`) and now
 * also supports an explicit Socket.IO acknowledgement callback.
 *
 * This helper waits for either the reference `form:submitted` event or the
 * acknowledgement callback, and always settles within a bounded timeout so the
 * UI can leave the "جاري الإرسال..." state even if an acknowledgement is lost.
 */

export const HEALTH_SUBMIT_TIMEOUT_MS = 12_000;

export type HealthSubmissionErrorCode =
  | "socket_not_connected"
  | "disconnected"
  | "timeout"
  | "rejected"
  | "server_error"
  | "emit_failed";

export class HealthSubmissionError extends Error {
  readonly code: HealthSubmissionErrorCode;

  constructor(code: HealthSubmissionErrorCode, message: string) {
    super(message);
    this.name = "HealthSubmissionError";
    this.code = code;
  }
}

export interface HealthSubmissionSocket {
  connected: boolean;
  on(event: string, handler: (payload: any) => void): void;
  off(event: string, handler?: (payload: any) => void): void;
  emit(event: string, payload?: any, ack?: (response?: any) => void): void;
}

export interface HealthSubmissionResponse {
  formType?: string;
  success?: boolean;
  formId?: string;
  step?: string;
  event?: string;
  uuid?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface SubmitHealthOptions {
  timeoutMs?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function healthSubmissionErrorMessage(error: unknown): string {
  if (error instanceof HealthSubmissionError) {
    if (error.code === "socket_not_connected" || error.code === "disconnected") {
      return "الاتصال غير متاح. يرجى المحاولة مرة أخرى.";
    }
  }
  return "تعذر تأكيد إرسال البيانات. يرجى المحاولة مرة أخرى.";
}

/**
 * Emit `health:submitted` and resolve once the backend confirms persistence.
 * Rejects on explicit failure, missing acknowledgement (timeout), or socket
 * loss, and always removes every temporary listener before settling.
 */
export function submitHealthStep1(
  socket: HealthSubmissionSocket | null | undefined,
  payload: Record<string, unknown>,
  options: SubmitHealthOptions = {},
): Promise<HealthSubmissionResponse> {
  const timeoutMs = options.timeoutMs ?? HEALTH_SUBMIT_TIMEOUT_MS;

  return new Promise<HealthSubmissionResponse>((resolve, reject) => {
    if (!socket || !socket.connected) {
      reject(new HealthSubmissionError("socket_not_connected", "Socket is not connected"));
      return;
    }

    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const cleanup = (): void => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      socket.off("form:submitted", onFormSubmitted);
      socket.off("error", onSocketError);
      socket.off("disconnect", onDisconnect);
    };

    const settle = (
      callback: (value: any) => void,
      value: HealthSubmissionResponse | HealthSubmissionError,
    ): void => {
      if (settled) return;
      settled = true;
      cleanup();
      callback(value);
    };

    const succeed = (response: Record<string, unknown>): void => {
      settle(resolve, response as HealthSubmissionResponse);
    };

    const fail = (error: HealthSubmissionError): void => {
      settle(reject, error);
    };

    function onFormSubmitted(rawPayload: unknown): void {
      if (!isRecord(rawPayload)) return;
      if (rawPayload.formType !== "health_care") return;
      if (rawPayload.success !== true) {
        fail(new HealthSubmissionError("rejected", "Health submission was rejected"));
        return;
      }
      succeed(rawPayload);
    }

    const onAck = (rawAck: unknown): void => {
      if (!isRecord(rawAck)) return;
      if (typeof rawAck.formType === "string" && rawAck.formType !== "health_care") return;
      if (rawAck.success !== true) {
        fail(new HealthSubmissionError("rejected", "Health submission acknowledgement was rejected"));
        return;
      }
      succeed(rawAck);
    };

    function onSocketError(rawPayload: unknown): void {
      const record = isRecord(rawPayload) ? rawPayload : {};
      const eventName = typeof record.event === "string" ? record.event : "";
      if (eventName && eventName !== "health:submitted") return;
      const message =
        typeof record.message === "string" && record.message.trim()
          ? record.message
          : "Health submission failed";
      fail(new HealthSubmissionError("server_error", message));
    }

    function onDisconnect(): void {
      fail(new HealthSubmissionError("disconnected", "Socket disconnected before acknowledgement"));
    }

    socket.on("form:submitted", onFormSubmitted);
    socket.on("error", onSocketError);
    socket.on("disconnect", onDisconnect);
    timer = setTimeout(() => {
      fail(new HealthSubmissionError("timeout", "Health submission acknowledgement timed out"));
    }, timeoutMs);

    try {
      socket.emit("health:submitted", payload, onAck);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Health submission emit failed";
      fail(new HealthSubmissionError("emit_failed", message));
    }
  });
}

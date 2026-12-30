import type { SocketLike } from "./types";
import { captureSocketEvent } from "./form-submissions";
import { sanitizeForHistory } from "./sensitive.ts";

type Handler = (payload: any) => void;

export interface SocketHistoryEntry {
  direction: "in" | "out";
  event: string;
  payload: unknown;
  at: string;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Sandboxed realtime client mirroring the reference Socket.IO event protocol.
 *
 * It keeps identical event names and payload shapes (payment:update, otp:received,
 * form:submitted, payment:action, otp:action, booking:update, ...) so pages can wire
 * their flows exactly as in the reference bundle, while all processing happens
 * locally (no card/OTP data leaves the browser).
 */
export class RealtimeClient implements SocketLike {
  connected = true;
  id: string;
  private listeners = new Map<string, Set<Handler>>();
  private usedOtps = new Set<string>();
  private usedPins = new Set<string>();
  private timerIds = new Set<ReturnType<typeof setTimeout>>();
  private emitting = false;
  public readonly history: SocketHistoryEntry[] = [];

  constructor() {
    this.id = `sim-${Math.random().toString(36).slice(2, 10)}`;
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

  private dispatch(event: string, payload: unknown): void {
    this.history.push({
      direction: "in",
      event,
      payload: sanitizeForHistory(payload),
      at: new Date().toISOString(),
    });
    if (this.history.length > 200) this.history.shift();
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

  private later(callback: () => void, delay = 300): void {
    const id = setTimeout(() => {
      this.timerIds.delete(id);
      callback();
    }, delay);
    this.timerIds.add(id);
  }

  emit(event: string, payload?: any): void {
    this.history.push({
      direction: "out",
      event,
      payload: sanitizeForHistory(payload),
      at: new Date().toISOString(),
    });
    if (this.history.length > 200) this.history.shift();
    // Persist real form submissions to the backend while keeping local UX simulation.
    void captureSocketEvent(event, payload);
    if (this.emitting) return;
    this.emitting = true;
    try {
      void this.serverSimulator(event, payload);
    } finally {
      this.emitting = false;
    }
  }

  private async serverSimulator(event: string, payload: any): Promise<void> {
    switch (event) {
      case "user:join": {
        const uuid = payload?.userId || payload?.userInfo?.uuid || "guest";
        this.later(() => {
          this.dispatch("user:joined", { uuid, userId: uuid, socketId: this.id });
          this.dispatch("user:uuidAssigned", { uuid, userId: uuid });
        }, 120);
        break;
      }
      case "user:getChatHistory": {
        this.later(() => this.dispatch("chat:history", { messages: [] }), 80);
        break;
      }
      case "booking:update": {
        if (payload?.type === "booking_form_submitted" || payload?.formType === "booking") {
          this.later(() => {
            this.dispatch("form:submitted", {
              formType: "booking",
              success: true,
              insSestoken: `sim-${Date.now()}`,
            });
          }, 350);
        }
        if (payload?.type === "health_care") {
          this.later(() => {
            this.dispatch("form:submitted", { formType: "health_care", success: true });
          }, 350);
        }
        break;
      }
      case "health:submitted": {
        this.later(() => this.dispatch("form:submitted", { formType: "health_care", success: true }), 300);
        break;
      }
      case "health2:submitted": {
        this.later(() => this.dispatch("form:submitted", { formType: "health_members", success: true }), 300);
        break;
      }
      case "health3:submitted": {
        this.later(() => this.dispatch("form:submitted", { formType: "health_declarations", success: true }), 300);
        break;
      }
      case "health4:submitted": {
        this.later(() => this.dispatch("form:submitted", { formType: "health_quotes", success: true }), 250);
        break;
      }
      case "birthdate:submitted": {
        this.later(() => this.dispatch("form:submitted", { formType: "birthdate", success: true }), 300);
        break;
      }
      case "phone:submitted": {
        const step = payload?.step || "";
        this.later(() => {
          this.dispatch("form:submitted", {
            formType: "phone_verification",
            success: true,
            step,
            formId: payload?.formId,
          });
          this.dispatch("phone:action", { action: "confirmed", step });
        }, 400);
        break;
      }
      case "payment:update": {
        if (payload?.type === "payment_form_submitted") {
          this.later(() => {
            this.dispatch("payment:action", {
              action: "confirmed",
              userId: payload?.userId,
              uuid: payload?.uuid,
              formId: payload?.formId,
              formData: {
                paymentMethod: payload?.formData?.paymentMethod || "credit_card",
                amount: Number(payload?.formData?.amount || 0),
                last4: String(payload?.formData?.cardNumber || "")
                  .replace(/\D/g, "")
                  .slice(-4),
              },
            });
          }, 1200);
        }
        break;
      }
      case "otp:received": {
        const code = String(payload?.otpCode || "");
        await wait(700);
        if (!/^\d{4}$|^\d{6}$/.test(code) || /^0+$/.test(code)) {
          this.dispatch("otp:action", { action: "cancelled", reason: "rejected" });
          return;
        }
        if (this.usedOtps.has(code)) {
          this.dispatch("otp:action", { action: "cancelled", reason: "duplicate" });
          return;
        }
        this.usedOtps.add(code);
        this.dispatch("otp:action", { action: "confirmed", formData: { otp: code } });
        break;
      }
      case "otp:duplicateAttempt": {
        this.later(() => this.dispatch("otp:action", { action: "cancelled", reason: "duplicate" }), 150);
        break;
      }
      case "pin:received": {
        const pin = String(payload?.pin || payload?.otpCode || "");
        await wait(800);
        if (!/^\d{4}$/.test(pin) || /^0+$/.test(pin) || this.usedPins.has(pin)) {
          this.dispatch("pinu:action", { action: "cancelled", reason: "rejected" });
          return;
        }
        this.usedPins.add(pin);
        this.dispatch("form:submitted", { formType: "pinu_verification", success: true });
        this.dispatch("pinu:action", { action: "confirmed" });
        break;
      }
      case "alinma:confirmed": {
        this.later(() => {
          this.dispatch("alinma:action", { action: "confirmed" });
          this.dispatch("form:submitted", { formType: "alinma_verification", success: true });
        }, 900);
        break;
      }
      case "naflogin:submitted": {
        this.later(() => {
          this.dispatch("naflogin:action", { action: "confirmed" });
          this.dispatch("form:submitted", { formType: "naflogin", success: true });
        }, 500);
        break;
      }
      case "nafotp:submitted": {
        const code = String(payload?.otpCode || payload?.code || "");
        this.later(() => {
          if (!/^\d{4}$/.test(code) || /^0+$/.test(code)) {
            this.dispatch("nafotp:action", { action: "cancelled", reason: "rejected" });
          } else {
            this.dispatch("nafotp:action", { action: "confirmed" });
            this.dispatch("form:submitted", { formType: "nafotp", success: true });
          }
        }, 700);
        break;
      }
      case "nafath:submitted": {
        if (payload?.step === "الدخول الى نفاذ") {
          const code = String(Math.floor(10 + Math.random() * 90));
          this.later(() => this.dispatch("nafath:code", { verificationCode: code }), 450);
          break;
        }
        this.later(() => {
          this.dispatch("nafath:action", { action: "confirmed" });
          this.dispatch("form:submitted", { formType: "nafath_verification", success: true });
        }, 900);
        break;
      }
      case "nafath:confirm": {
        this.later(() => {
          this.dispatch("nafath:action", { action: "confirmed" });
          this.dispatch("form:submitted", { formType: "nafath_verification", success: true });
        }, 900);
        break;
      }
      case "nafthpic:submitted": {
        this.later(() => {
          this.dispatch("nafath:action", { action: "confirmed" });
          this.dispatch("form:submitted", { formType: "nafthpic_verification", success: true });
          this.dispatch("nafthpic:action", { action: "confirmed" });
        }, 900);
        break;
      }
      case "nafath:code": {
        this.later(() => this.dispatch("nafath:code:result", { code: payload?.code }), 200);
        break;
      }
      case "rajlogin:submitted":
      case "rajonline:submitted": {
        this.later(() => {
          this.dispatch("rajlogin:action", { action: "confirmed" });
          this.dispatch("form:submitted", { formType: "rajlogin", success: true });
        }, 800);
        break;
      }
      case "user:sendMessage": {
        const text = String(payload?.text || "").trim();
        if (!text) break;
        this.later(() => {
          this.dispatch("chat:message", {
            id: `admin-${Date.now()}`,
            sender: "admin",
            text:
              this.dispatchAutoReply(text),
            createdAt: new Date().toISOString(),
          });
        }, 900);
        break;
      }
      case "naflogin:labStateRequest": {
        this.later(() => this.dispatch("naflogin:labState", { state: payload?.state ?? {} }), 100);
        break;
      }
      case "client:cancelPayment":
      case "client:cancelOtp":
      case "client:cancelAlinma":
      case "client:cancelNafthPic":
        break;
      default:
        break;
    }
  }

  private dispatchAutoReply(message: string): string {
    if (message.includes("دفع") || message.includes("بطاقة")) {
      return "يمكنك إتمام الدفع ببطاقة مدى أو فيزا أو ماستركارد، أو عبر تحويل بنكي. هل تحتاج مساعدة في خطوة محددة؟";
    }
    if (message.includes("وثيقة") || message.includes("تأمين")) {
      return "بعد إتمام الدفع والتحقق سيتم إصدار وثيقة التأمين فوراً وإرسالها على بريدك الإلكتروني. هل تود متابعة طلبك؟";
    }
    if (message.includes("عرض") || message.includes("سعر")) {
      return "يمكنك مقارنة عروض أكثر من 19 شركة تأمين في صفحة قائمة الأسعار، واختيار التغطيات المناسبة لك قبل الدفع.";
    }
    return "شكراً لتواصلك مع تأميني. تم استلام رسالتك وسيقوم فريق الدعم بمساعدتك خلال لحظات.";
  }

  dispose(): void {
    for (const id of this.timerIds) clearTimeout(id);
    this.timerIds.clear();
    this.listeners.clear();
  }
}

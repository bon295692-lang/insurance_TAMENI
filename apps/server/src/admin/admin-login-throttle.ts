import { Injectable } from "@nestjs/common";

type AttemptWindow = {
  failures: number;
  firstFailureAt: number;
  blockedUntil: number;
};

export type ThrottleCheck = {
  allowed: boolean;
  retryAfterSeconds?: number;
};

export type ThrottleFailure = {
  blocked: boolean;
  attemptsRemaining: number;
  retryAfterSeconds?: number;
};

/**
 * Small in-process login throttle for admin credentials.
 *
 * It complements the persistent audit log and constant-time password checks:
 * repeated failed attempts for the same username + client IP are temporarily
 * blocked with a bounded window. Production runs a single API container; the
 * state resets safely on restart.
 */
@Injectable()
export class AdminLoginThrottle {
  readonly maxAttempts = 5;
  readonly windowMs = 15 * 60 * 1000;
  readonly blockMs = 15 * 60 * 1000;
  private readonly attempts = new Map<string, AttemptWindow>();

  check(key: string, now = Date.now()): ThrottleCheck {
    this.prune(now);
    const entry = this.attempts.get(key);
    if (!entry) return { allowed: true };
    if (entry.blockedUntil > now) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.blockedUntil - now) / 1000))
      };
    }
    if (now - entry.firstFailureAt >= this.windowMs) {
      this.attempts.delete(key);
      return { allowed: true };
    }
    return { allowed: true };
  }

  recordFailure(key: string, now = Date.now()): ThrottleFailure {
    this.prune(now);
    const current = this.attempts.get(key);
    const entry: AttemptWindow =
      current && now - current.firstFailureAt < this.windowMs
        ? current
        : { failures: 0, firstFailureAt: now, blockedUntil: 0 };
    entry.failures += 1;
    if (entry.failures >= this.maxAttempts) {
      entry.blockedUntil = now + this.blockMs;
      this.attempts.set(key, entry);
      return {
        blocked: true,
        attemptsRemaining: 0,
        retryAfterSeconds: Math.ceil(this.blockMs / 1000)
      };
    }
    this.attempts.set(key, entry);
    return {
      blocked: false,
      attemptsRemaining: Math.max(0, this.maxAttempts - entry.failures)
    };
  }

  reset(key: string): void {
    this.attempts.delete(key);
  }

  clear(): void {
    this.attempts.clear();
  }

  private prune(now: number): void {
    for (const [key, entry] of this.attempts) {
      if (entry.blockedUntil > 0) {
        if (entry.blockedUntil <= now) this.attempts.delete(key);
        continue;
      }
      if (now - entry.firstFailureAt >= this.windowMs) this.attempts.delete(key);
    }
  }
}

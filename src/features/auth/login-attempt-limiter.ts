/**
 * In-memory login rate limiter (account lockout).
 *
 * After `maxFailedAttempts` failed logins for the same phone + IP pair
 * inside `windowMs`, further attempts are blocked for `lockoutMs`.
 * A successful login clears the counter.
 *
 * Note: state lives in this process only, which fits the current
 * single-instance Render deployment. If the API is scaled to several
 * instances, move this state to Redis so all instances share it.
 */
export interface LoginAttemptLimiterOptions {
  maxFailedAttempts?: number;
  windowMs?: number;
  lockoutMs?: number;
  now?: () => number;
}

interface AttemptRecord {
  failures: number;
  firstFailureAt: number;
  lockedUntil: number;
}

export class LoginAttemptLimiter {
  private readonly maxFailedAttempts: number;
  private readonly windowMs: number;
  private readonly lockoutMs: number;
  private readonly now: () => number;
  private readonly records = new Map<string, AttemptRecord>();

  constructor(options: LoginAttemptLimiterOptions = {}) {
    this.maxFailedAttempts = options.maxFailedAttempts ?? 5;
    this.windowMs = options.windowMs ?? 15 * 60 * 1000;
    this.lockoutMs = options.lockoutMs ?? 15 * 60 * 1000;
    this.now = options.now ?? Date.now;
  }

  /** Milliseconds until the key may try again, or 0 when not locked. */
  retryAfterMs(key: string): number {
    const record = this.records.get(key);
    if (!record) return 0;
    const remaining = record.lockedUntil - this.now();
    if (remaining <= 0) {
      if (record.lockedUntil > 0) this.records.delete(key);
      return 0;
    }
    return remaining;
  }

  /** Records one failed attempt; returns ms of lockout if it just locked. */
  recordFailure(key: string): number {
    const now = this.now();
    let record = this.records.get(key);
    if (!record || now - record.firstFailureAt > this.windowMs) {
      record = { failures: 0, firstFailureAt: now, lockedUntil: 0 };
      this.records.set(key, record);
    }
    record.failures += 1;
    if (record.failures >= this.maxFailedAttempts) {
      record.lockedUntil = now + this.lockoutMs;
      return this.lockoutMs;
    }
    return 0;
  }

  recordSuccess(key: string): void {
    this.records.delete(key);
  }
}

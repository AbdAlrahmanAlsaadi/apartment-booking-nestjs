import { LoginAttemptLimiter } from "./login-attempt-limiter";

describe("LoginAttemptLimiter", () => {
  const minute = 60 * 1000;

  function makeLimiter(start = 0) {
    let now = start;
    const limiter = new LoginAttemptLimiter({
      maxFailedAttempts: 5,
      windowMs: 15 * minute,
      lockoutMs: 15 * minute,
      now: () => now,
    });
    return { limiter, advance: (ms: number) => (now += ms) };
  }

  it("allows attempts below the failure limit", () => {
    const { limiter } = makeLimiter();
    for (let i = 0; i < 4; i++) {
      expect(limiter.recordFailure("phone|ip")).toBe(0);
      expect(limiter.retryAfterMs("phone|ip")).toBe(0);
    }
  });

  it("locks after 5 failed attempts and unlocks after the lockout", () => {
    const { limiter, advance } = makeLimiter();
    for (let i = 0; i < 4; i++) limiter.recordFailure("phone|ip");
    expect(limiter.recordFailure("phone|ip")).toBe(15 * minute);
    expect(limiter.retryAfterMs("phone|ip")).toBe(15 * minute);
    advance(14 * minute);
    expect(limiter.retryAfterMs("phone|ip")).toBe(minute);
    advance(minute);
    expect(limiter.retryAfterMs("phone|ip")).toBe(0);
  });

  it("keeps different phone + IP pairs independent", () => {
    const { limiter } = makeLimiter();
    for (let i = 0; i < 5; i++) limiter.recordFailure("phone-a|ip-1");
    expect(limiter.retryAfterMs("phone-a|ip-1")).toBeGreaterThan(0);
    expect(limiter.retryAfterMs("phone-a|ip-2")).toBe(0);
    expect(limiter.retryAfterMs("phone-b|ip-1")).toBe(0);
  });

  it("clears the counter after a successful login", () => {
    const { limiter } = makeLimiter();
    for (let i = 0; i < 4; i++) limiter.recordFailure("phone|ip");
    limiter.recordSuccess("phone|ip");
    for (let i = 0; i < 4; i++) {
      expect(limiter.recordFailure("phone|ip")).toBe(0);
    }
    expect(limiter.retryAfterMs("phone|ip")).toBe(0);
  });

  it("forgets failures older than the window", () => {
    const { limiter, advance } = makeLimiter();
    for (let i = 0; i < 4; i++) limiter.recordFailure("phone|ip");
    advance(16 * minute);
    expect(limiter.recordFailure("phone|ip")).toBe(0);
    expect(limiter.retryAfterMs("phone|ip")).toBe(0);
  });
});

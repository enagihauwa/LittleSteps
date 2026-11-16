import { RateLimitedException } from "../common/filters/all-exceptions.filter";
import { BACKOFF, LoginBackoff, TOO_MANY_LOGIN_ATTEMPTS } from "./login-backoff.service";

const EMAIL = "ada@example.com";

function setup() {
  const backoff = new LoginBackoff();
  const clock = { t: 1_000_000 };
  backoff.now = () => clock.t;
  const advance = (ms: number) => {
    clock.t += ms;
  };
  /** Runs one attempt; returns "ok" or the Retry-After seconds it was refused with. */
  const attempt = (email = EMAIL): "ok" | number => {
    try {
      backoff.begin(email);
      return "ok";
    } catch (error) {
      if (error instanceof RateLimitedException) return error.retryAfterSeconds;
      throw error;
    }
  };
  return { backoff, advance, attempt, clock };
}

describe("LoginBackoff", () => {
  it("allows the first 5 attempts and pauses the next one for 30 seconds", () => {
    const { attempt } = setup();
    for (let i = 1; i <= BACKOFF.freeAttempts; i++) expect(attempt()).toBe("ok");
    expect(attempt()).toBe(30);
  });

  it("counts down the pause", () => {
    const { attempt, advance } = setup();
    for (let i = 0; i < 5; i++) attempt();
    advance(10_000);
    expect(attempt()).toBe(20);
    advance(19_000);
    expect(attempt()).toBe(1);
  });

  it("refused attempts do not extend the pause or add to the count", () => {
    const { attempt, advance } = setup();
    for (let i = 0; i < 5; i++) attempt();
    for (let i = 0; i < 50; i++) attempt(); // hammering while paused
    advance(30_000);
    expect(attempt()).toBe("ok"); // the pause ended exactly on time
    expect(attempt()).toBe(60); // and the next pause is only the second step
  });

  it("doubles the pause each time, up to 15 minutes", () => {
    const { attempt, advance } = setup();
    for (let i = 0; i < 5; i++) attempt();
    const delays: number[] = [];
    for (let step = 0; step < 8; step++) {
      advance(BACKOFF.maxDelayMs); // wait out whatever pause there is
      attempt(); // the allowed attempt after a pause
      const refused = attempt();
      delays.push(refused as number);
    }
    expect(delays.slice(0, 6)).toEqual([60, 120, 240, 480, 900, 900]);
    expect(Math.max(...delays)).toBe(BACKOFF.maxDelayMs / 1000);
  });

  it("a successful login clears the count", () => {
    const { backoff, attempt } = setup();
    for (let i = 0; i < 4; i++) attempt();
    backoff.succeeded(EMAIL);
    for (let i = 0; i < 5; i++) expect(attempt()).toBe("ok");
    expect(attempt()).toBe(30);
  });

  it("a success after the pause started also clears it", () => {
    const { backoff, attempt, advance } = setup();
    for (let i = 0; i < 5; i++) attempt();
    advance(30_000);
    attempt();
    backoff.succeeded(EMAIL);
    expect(attempt()).toBe("ok");
  });

  it("forgets the count after 30 minutes without attempts", () => {
    const { attempt, advance } = setup();
    for (let i = 0; i < 4; i++) attempt();
    advance(BACKOFF.forgetAfterMs + 1);
    for (let i = 0; i < 5; i++) expect(attempt()).toBe("ok");
    expect(attempt()).toBe(30);
  });

  it("keeps emails separate", () => {
    const { attempt } = setup();
    for (let i = 0; i < 5; i++) attempt("one@example.com");
    expect(attempt("one@example.com")).toBe(30);
    expect(attempt("two@example.com")).toBe("ok");
  });

  it("treats an email nobody registered exactly like a real one (no account hunting)", () => {
    const real = setup();
    const unknown = setup();
    const a: (string | number)[] = [];
    const b: (string | number)[] = [];
    for (let i = 0; i < 8; i++) {
      a.push(real.attempt("real@example.com"));
      b.push(unknown.attempt("nobody-here@example.com"));
    }
    expect(a).toEqual(b);
  });

  it("counts an attempt when it starts, so a burst of parallel guesses cannot slip through", () => {
    const { attempt } = setup();
    const results = Array.from({ length: 20 }, () => attempt()); // none of them has "finished"
    expect(results.filter((r) => r === "ok")).toHaveLength(BACKOFF.freeAttempts);
    expect(results.filter((r) => r !== "ok")).toHaveLength(15);
  });

  it("refuses with a plain message and a 429", () => {
    const { backoff } = setup();
    for (let i = 0; i < 5; i++) backoff.begin(EMAIL);
    try {
      backoff.begin(EMAIL);
      throw new Error("should have been refused");
    } catch (error) {
      const e = error as RateLimitedException;
      expect(e).toBeInstanceOf(RateLimitedException);
      expect(e.getStatus()).toBe(429);
      expect(e.getResponse()).toEqual({ message: TOO_MANY_LOGIN_ATTEMPTS, code: "RATE_LIMITED" });
      expect(JSON.stringify(e.getResponse())).not.toContain(EMAIL);
    }
  });

  it("holds emails only as hashes (nothing readable is kept)", () => {
    const { backoff } = setup();
    backoff.begin("secret.person@example.com");
    const keys = [...(backoff as unknown as { entries: Map<string, unknown> }).entries.keys()];
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(keys.join("")).not.toContain("secret");
  });

  it("stays within its memory bound, dropping the oldest entries", () => {
    const { backoff, advance } = setup();
    for (let i = 0; i < BACKOFF.maxEntries + 50; i++) {
      backoff.begin(`user-${i}@example.com`);
      advance(1);
    }
    expect(backoff.size).toBeLessThanOrEqual(BACKOFF.maxEntries);
    expect(backoff.size).toBeGreaterThan(BACKOFF.maxEntries - 10);
  });

  it("clears out forgotten entries first when it is full", () => {
    const { backoff, advance } = setup();
    for (let i = 0; i < BACKOFF.maxEntries; i++) backoff.begin(`old-${i}@example.com`);
    advance(BACKOFF.forgetAfterMs + 1);
    backoff.begin("fresh@example.com");
    expect(backoff.size).toBe(1);
  });
});

import "reflect-metadata";

import { AUTH_LIMITS, AuthThrottle, MINUTE_MS, rateLimitScale, scaledLimit } from "./rate-limit";

describe("rate limit scale", () => {
  const original = process.env["RATE_LIMIT_SCALE"];
  afterEach(() => {
    if (original === undefined) delete process.env["RATE_LIMIT_SCALE"];
    else process.env["RATE_LIMIT_SCALE"] = original;
  });

  it("is 1 when unset", () => {
    delete process.env["RATE_LIMIT_SCALE"];
    expect(rateLimitScale()).toBe(1);
  });

  it.each([
    ["1000", 1000],
    ["2", 2],
    ["1", 1],
  ])("reads %s", (raw, expected) => {
    process.env["RATE_LIMIT_SCALE"] = raw;
    expect(rateLimitScale()).toBe(expected);
  });

  it.each(["0", "0.5", "-3", "abc", "", "NaN", "Infinity"])(
    "ignores the invalid value %p (never weakens below 1 or breaks)",
    (raw) => {
      process.env["RATE_LIMIT_SCALE"] = raw;
      expect(rateLimitScale()).toBe(1);
    },
  );

  it("scales a limit at the moment it is asked for (so a test can change it per app)", () => {
    const limit = scaledLimit(10);
    process.env["RATE_LIMIT_SCALE"] = "1";
    expect(limit()).toBe(10);
    process.env["RATE_LIMIT_SCALE"] = "1000";
    expect(limit()).toBe(10_000);
  });
});

describe("AUTH_LIMITS", () => {
  it("keeps the sensitive routes strict (5 to 10 a minute for register and login)", () => {
    expect(AUTH_LIMITS.register).toBeGreaterThanOrEqual(5);
    expect(AUTH_LIMITS.register).toBeLessThanOrEqual(10);
    expect(AUTH_LIMITS.login).toBeGreaterThanOrEqual(5);
    expect(AUTH_LIMITS.login).toBeLessThanOrEqual(10);
    expect(AUTH_LIMITS.refresh).toBeGreaterThan(AUTH_LIMITS.login); // automatic calls are looser
    expect(MINUTE_MS).toBe(60_000);
  });

  it("AuthThrottle writes the limit and window onto the route", () => {
    class Probe {
      @AuthThrottle("login")
      handler() {}
    }
    const limit = Reflect.getMetadata(
      "THROTTLER:LIMITdefault",
      Probe.prototype.handler,
    ) as () => number;
    expect(typeof limit).toBe("function");
    delete process.env["RATE_LIMIT_SCALE"];
    expect(limit()).toBe(AUTH_LIMITS.login);
    expect(Reflect.getMetadata("THROTTLER:TTLdefault", Probe.prototype.handler)).toBe(MINUTE_MS);
  });
});

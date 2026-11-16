import { parseEnv } from "./env.schema";

const validDev = {
  NODE_ENV: "development",
  PORT: "4000",
  WEB_BASE_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://user:pass@localhost:5442/littlesteps?schema=public",
  JWT_ACCESS_SECRET: "CHANGE_ME_dev_only_access_secret_not_for_production",
  COOKIE_SECURE: "false",
  MAIL_HOST: "localhost",
  MAIL_PORT: "1125",
  MAIL_FROM: "LittleSteps <no-reply@littlesteps.local>",
};

const validProd = {
  ...validDev,
  NODE_ENV: "production",
  WEB_BASE_URL: "https://app.example.org",
  DATABASE_URL: "postgresql://app:s3cure-Pr0d-value@db.internal:5432/ls?sslmode=require",
  JWT_ACCESS_SECRET: "q8Zr2vVbX1nKp7TtYw4LfGhJd9SaUeMc3RoNxIiBkAyP",
  COOKIE_SECURE: "true",
};

function messageFor(raw: Record<string, unknown>): string {
  try {
    parseEnv(raw);
  } catch (e) {
    return (e as Error).message;
  }
  throw new Error("expected parseEnv to throw");
}

describe("parseEnv", () => {
  it("accepts a valid development environment and coerces types", () => {
    const env = parseEnv(validDev);
    expect(env.PORT).toBe(4000);
    expect(env.MAIL_PORT).toBe(1125);
    expect(env.COOKIE_SECURE).toBe(false);
    expect(env.NODE_ENV).toBe("development");
  });

  it("applies defaults for NODE_ENV, PORT and COOKIE_SECURE", () => {
    const { NODE_ENV: _n, PORT: _p, COOKIE_SECURE: _c, ...rest } = validDev;
    const env = parseEnv(rest);
    expect(env.NODE_ENV).toBe("development");
    expect(env.PORT).toBe(4800);
    expect(env.COOKIE_SECURE).toBe(false);
  });

  it("reports every missing or invalid variable in one readable error", () => {
    const message = messageFor({ NODE_ENV: "development", PORT: "99999" });
    expect(message).toContain("Invalid environment configuration");
    for (const key of ["PORT", "WEB_BASE_URL", "DATABASE_URL", "JWT_ACCESS_SECRET", "MAIL_HOST"]) {
      expect(message).toContain(key);
    }
  });

  it("rejects a non-postgres DATABASE_URL and a short JWT secret", () => {
    const message = messageFor({
      ...validDev,
      DATABASE_URL: "mysql://x",
      JWT_ACCESS_SECRET: "short",
    });
    expect(message).toContain("DATABASE_URL");
    expect(message).toContain("JWT_ACCESS_SECRET");
  });

  it("never echoes secret values in the error message", () => {
    const message = messageFor({ ...validDev, JWT_ACCESS_SECRET: "tooshort-secret-value" });
    expect(message).not.toContain("tooshort-secret-value");
  });

  it("accepts a properly configured production environment", () => {
    expect(parseEnv(validProd).NODE_ENV).toBe("production");
  });

  it("rejects placeholder secrets and dev credentials in production", () => {
    const message = messageFor({
      ...validProd,
      JWT_ACCESS_SECRET: validDev.JWT_ACCESS_SECRET,
      DATABASE_URL: validDev.DATABASE_URL.replace("user:pass", "littlesteps:littlesteps_dev_only"),
    });
    expect(message).toContain("JWT_ACCESS_SECRET: placeholder secret");
    expect(message).toContain("DATABASE_URL: development credentials");
  });

  it("requires secure cookies and https in production", () => {
    const message = messageFor({
      ...validProd,
      COOKIE_SECURE: "false",
      WEB_BASE_URL: "http://app.example.org",
    });
    expect(message).toContain("COOKIE_SECURE: must be true");
    expect(message).toContain("WEB_BASE_URL: must use https");
  });

  it("forbids demo account seeding configuration in production", () => {
    const message = messageFor({ ...validProd, SEED_DEMO_PASSWORD: "anything" });
    expect(message).toContain("SEED_DEMO_PASSWORD");
  });
});

describe("rate limiting and proxy settings", () => {
  it("default to the real limits and no trusted proxy", () => {
    const env = parseEnv(validDev);
    expect(env.RATE_LIMIT_SCALE).toBe(1);
    expect(env.TRUST_PROXY).toBe(0);
  });

  it("accept a raised scale (tests) and a proxy count", () => {
    const env = parseEnv({ ...validDev, RATE_LIMIT_SCALE: "1000", TRUST_PROXY: "1" });
    expect(env.RATE_LIMIT_SCALE).toBe(1000);
    expect(env.TRUST_PROXY).toBe(1);
  });

  it.each(["0", "0.5", "-1", "abc", "100000"])("reject a RATE_LIMIT_SCALE of %p", (value) => {
    expect(messageFor({ ...validDev, RATE_LIMIT_SCALE: value })).toMatch(/RATE_LIMIT_SCALE/);
  });

  it.each(["-1", "6", "1.5", "yes"])("reject a TRUST_PROXY of %p", (value) => {
    expect(messageFor({ ...validDev, TRUST_PROXY: value })).toMatch(/TRUST_PROXY/);
  });

  it("production must use the real limits (a raised scale would switch protection off)", () => {
    expect(messageFor({ ...validProd, RATE_LIMIT_SCALE: "1000" })).toMatch(
      /RATE_LIMIT_SCALE: must be 1 in production/,
    );
    expect(parseEnv({ ...validProd, RATE_LIMIT_SCALE: "1", TRUST_PROXY: "1" }).TRUST_PROXY).toBe(1);
  });
});

describe("mail settings", () => {
  it("need no login for a local mail catcher", () => {
    const env = parseEnv(validDev);
    expect(env.MAIL_USER).toBeUndefined();
    expect(env.MAIL_SECURE).toBe(false);
  });

  it("take a login only as a pair", () => {
    expect(messageFor({ ...validDev, MAIL_USER: "u" })).toMatch(/MAIL_USER and MAIL_PASSWORD/);
    expect(messageFor({ ...validDev, MAIL_PASSWORD: "p" })).toMatch(/MAIL_USER and MAIL_PASSWORD/);
    expect(
      parseEnv({ ...validDev, MAIL_USER: "u", MAIL_PASSWORD: "p", MAIL_SECURE: "true" })
        .MAIL_SECURE,
    ).toBe(true);
  });
});

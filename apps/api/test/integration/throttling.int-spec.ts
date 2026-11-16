import { LoginBackoff } from "../../src/auth/login-backoff.service";
import { AUTH_LIMITS } from "../../src/common/rate-limit";
import { TEST_PASSWORD } from "../factories";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const WRONG = "definitely-not-the-password";
let counter = 0;
const uniqueEmail = () => `throttle-${++counter}-${Date.now()}@example.test`;

describe("rate limiting and login backoff (real PostgreSQL)", () => {
  const db = useTestDatabase();

  /** One shared app with the REAL limits (scale 1). */
  describe("per-IP limits on the auth routes", () => {
    let t: TestApp;
    beforeAll(async () => {
      t = await createTestApp({ env: { RATE_LIMIT_SCALE: "1" } });
    });
    afterAll(async () => {
      await t.close();
    });

    const post = (app: TestApp, path: string, body: object = {}) =>
      app.agent().post(path).send(body);
    const login = (app: TestApp, email = uniqueEmail(), password = WRONG) =>
      post(app, "/api/v1/auth/login", { email, password });

    it("login: 10 attempts a minute, then 429 with Retry-After in the uniform format", async () => {
      expect(AUTH_LIMITS.login).toBe(10);
      for (let i = 0; i < AUTH_LIMITS.login; i++) expect((await login(t)).status).toBe(401);
      const res = await login(t);
      expect(res.status).toBe(429);
      expect(res.body).toMatchObject({
        statusCode: 429,
        code: "RATE_LIMITED",
        error: "Too Many Requests",
      });
      expect(typeof res.body.requestId).toBe("string");
      const retryAfter = Number(res.headers["retry-after"]);
      expect(Number.isInteger(retryAfter)).toBe(true);
      expect(retryAfter).toBeGreaterThan(0);
      expect(retryAfter).toBeLessThanOrEqual(60);
      expect(res.headers["set-cookie"]).toBeUndefined();
    });

    it("a throttled login is refused before the password is checked, even with the right one", async () => {
      const parent = await db.make.parent();
      const res = await login(t, parent.email, TEST_PASSWORD); // the login bucket is already full
      expect(res.status).toBe(429);
      expect(await db.prisma.refreshSession.count()).toBe(0);
    });

    it("each route has its own counter: a full login bucket does not block logout or register", async () => {
      expect((await post(t, "/api/v1/auth/logout")).status).toBe(204);
      expect((await post(t, "/api/v1/auth/register", {})).status).toBe(400); // validation, not 429
    });

    it("register: 5 a minute, then 429", async () => {
      const fresh = await createTestApp({ env: { RATE_LIMIT_SCALE: "1" } });
      try {
        expect(AUTH_LIMITS.register).toBe(5);
        for (let i = 0; i < AUTH_LIMITS.register; i++) {
          expect((await post(fresh, "/api/v1/auth/register", {})).status).toBe(400);
        }
        const res = await post(fresh, "/api/v1/auth/register", {});
        expect(res.status).toBe(429);
        expect(res.headers["retry-after"]).toBeDefined();
      } finally {
        await fresh.close();
      }
    });

    it("refresh and logout: 30 a minute, then 429", async () => {
      const fresh = await createTestApp({ env: { RATE_LIMIT_SCALE: "1" } });
      try {
        for (let i = 0; i < AUTH_LIMITS.refresh; i++) {
          expect((await post(fresh, "/api/v1/auth/refresh")).status).toBe(401);
        }
        expect((await post(fresh, "/api/v1/auth/refresh")).status).toBe(429);
        for (let i = 0; i < AUTH_LIMITS.logout; i++) {
          expect((await post(fresh, "/api/v1/auth/logout")).status).toBe(204);
        }
        expect((await post(fresh, "/api/v1/auth/logout")).status).toBe(429);
      } finally {
        await fresh.close();
      }
    });

    it("health checks are never throttled (monitors poll them)", async () => {
      for (let i = 0; i < 130; i++)
        expect((await t.request().get("/api/v1/health")).status).toBe(200);
    });

    it("the limits are per IP: a limit reached from one address does not affect another (proxy aware)", async () => {
      const proxied = await createTestApp({ env: { RATE_LIMIT_SCALE: "1", TRUST_PROXY: "1" } });
      try {
        const from = (ip: string) =>
          proxied
            .agent()
            .post("/api/v1/auth/login")
            .set("X-Forwarded-For", ip)
            .send({ email: uniqueEmail(), password: WRONG });
        for (let i = 0; i < 10; i++) expect((await from("10.0.0.1")).status).toBe(401);
        expect((await from("10.0.0.1")).status).toBe(429);
        expect((await from("10.0.0.2")).status).toBe(401); // a different client: its own bucket
      } finally {
        await proxied.close();
      }
    });

    it("behind one trusted proxy, a faked left part of X-Forwarded-For does not evade the limit", async () => {
      const proxied = await createTestApp({ env: { RATE_LIMIT_SCALE: "1", TRUST_PROXY: "1" } });
      try {
        // The proxy appends the real client address on the right; the attacker controls the left.
        const spoof = (n: number) =>
          proxied
            .agent()
            .post("/api/v1/auth/login")
            .set("X-Forwarded-For", `6.6.6.${n}, 10.9.9.9`)
            .send({ email: uniqueEmail(), password: WRONG });
        for (let i = 0; i < 10; i++) expect((await spoof(i)).status).toBe(401);
        expect((await spoof(99)).status).toBe(429);
      } finally {
        await proxied.close();
      }
    });

    it("with no trusted proxy configured, X-Forwarded-For is ignored entirely (cannot be faked)", async () => {
      const direct = await createTestApp({ env: { RATE_LIMIT_SCALE: "1", TRUST_PROXY: "0" } });
      try {
        const spoof = (n: number) =>
          direct
            .agent()
            .post("/api/v1/auth/login")
            .set("X-Forwarded-For", `7.7.7.${n}`)
            .send({ email: uniqueEmail(), password: WRONG });
        for (let i = 0; i < 10; i++) expect((await spoof(i)).status).toBe(401);
        expect((await spoof(200)).status).toBe(429);
      } finally {
        await direct.close();
      }
    });
  });

  /** The IP limits are raised (scale 1000) so only the per-email backoff is being tested. */
  describe("per-email failed-login backoff", () => {
    let t: TestApp;
    beforeAll(async () => {
      t = await createTestApp(); // test default: RATE_LIMIT_SCALE=1000
    });
    afterAll(async () => {
      await t.close();
    });
    afterEach(() => {
      t.app.get(LoginBackoff).now = () => Date.now();
    });

    const attempt = (email: string, password = WRONG) =>
      t.agent().post("/api/v1/auth/login").send({ email, password });
    const statuses = async (email: string, count: number, password = WRONG) => {
      const out: number[] = [];
      for (let i = 0; i < count; i++) out.push((await attempt(email, password)).status);
      return out;
    };

    it("allows 5 attempts for an email, then answers 429 with Retry-After of about 30 seconds", async () => {
      const email = uniqueEmail();
      expect(await statuses(email, 5)).toEqual([401, 401, 401, 401, 401]);
      const res = await attempt(email);
      expect(res.status).toBe(429);
      expect(res.body).toMatchObject({
        code: "RATE_LIMITED",
        message: expect.stringMatching(/sign-in attempts/),
      });
      const retryAfter = Number(res.headers["retry-after"]);
      expect(retryAfter).toBeGreaterThanOrEqual(25);
      expect(retryAfter).toBeLessThanOrEqual(30);
      expect(JSON.stringify(res.body)).not.toContain(email);
      expect(res.headers["set-cookie"]).toBeUndefined();
    });

    it("while paused even the CORRECT password is refused (otherwise a guesser could tell when they hit it)", async () => {
      const parent = await db.make.parent();
      await statuses(parent.email, 5);
      expect((await attempt(parent.email, TEST_PASSWORD)).status).toBe(429);
      expect(await db.prisma.refreshSession.count()).toBe(0);
    });

    it("treats a real account and an unknown email identically (no account hunting)", async () => {
      const parent = await db.make.parent();
      const known = await statuses(parent.email, 8);
      const unknown = await statuses(uniqueEmail(), 8);
      expect(known).toEqual(unknown);
      expect(known).toEqual([401, 401, 401, 401, 401, 429, 429, 429]);
    });

    it("keeps emails separate: one account being guessed does not pause another", async () => {
      const victim = await db.make.parent();
      const other = await db.make.parent();
      await statuses(victim.email, 6);
      expect((await attempt(other.email, TEST_PASSWORD)).status).toBe(200);
    });

    it("ignores capitalisation and spaces: they count towards the same email", async () => {
      const email = `Mixed.Case-${Date.now()}@Example.test`;
      const variants = [
        email,
        ` ${email.toLowerCase()} `,
        email.toUpperCase(),
        email.toLowerCase(),
        `  ${email}`,
      ];
      for (const v of variants) expect((await attempt(v)).status).toBe(401);
      expect((await attempt(email.toLowerCase())).status).toBe(429);
    });

    it("a correct login clears the count", async () => {
      const parent = await db.make.parent();
      expect(await statuses(parent.email, 3)).toEqual([401, 401, 401]);
      expect((await attempt(parent.email, TEST_PASSWORD)).status).toBe(200);
      expect(await statuses(parent.email, 6)).toEqual([401, 401, 401, 401, 401, 429]);
    });

    it("a burst of parallel guesses cannot get past the limit: exactly 5 are processed", async () => {
      const email = uniqueEmail();
      const results = await Promise.all(Array.from({ length: 20 }, () => attempt(email)));
      const codes = results.map((r) => r.status);
      expect(codes.filter((c) => c === 401)).toHaveLength(5);
      expect(codes.filter((c) => c === 429)).toHaveLength(15);
    });

    it("refused attempts do not make the pause longer (hammering cannot lock someone out for good)", async () => {
      const email = uniqueEmail();
      await statuses(email, 5);
      const first = Number((await attempt(email)).headers["retry-after"]);
      for (let i = 0; i < 25; i++) await attempt(email);
      const last = Number((await attempt(email)).headers["retry-after"]);
      expect(last).toBeLessThanOrEqual(first);
    });

    it("after the pause the email can try again, and the next pause is twice as long", async () => {
      const email = uniqueEmail();
      await statuses(email, 5);
      expect((await attempt(email)).status).toBe(429);
      const backoff = t.app.get(LoginBackoff);
      backoff.now = () => Date.now() + 31_000; // 31 seconds later
      expect((await attempt(email)).status).toBe(401); // allowed again
      const second = await attempt(email);
      expect(second.status).toBe(429);
      const retryAfter = Number(second.headers["retry-after"]);
      expect(retryAfter).toBeGreaterThan(50);
      expect(retryAfter).toBeLessThanOrEqual(60);
    });

    it("the pause never exceeds 15 minutes", async () => {
      const email = uniqueEmail();
      const backoff = t.app.get(LoginBackoff);
      let offset = 0;
      backoff.now = () => Date.now() + offset;
      await statuses(email, 5);
      for (let i = 0; i < 12; i++) {
        offset += 16 * 60_000; // wait out any pause (within the 30-minute memory)
        await attempt(email);
      }
      const res = await attempt(email);
      expect(res.status).toBe(429);
      expect(Number(res.headers["retry-after"])).toBeLessThanOrEqual(900);
    });

    it("does not touch the database while an email is paused", async () => {
      const email = uniqueEmail();
      await statuses(email, 5);
      const before = await db.prisma.refreshSession.count();
      for (let i = 0; i < 5; i++) expect((await attempt(email)).status).toBe(429);
      expect(await db.prisma.refreshSession.count()).toBe(before);
    });
  });
});

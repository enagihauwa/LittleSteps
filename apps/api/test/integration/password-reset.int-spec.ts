import { REFRESH_COOKIE } from "../../src/auth/auth.constants";
import { RESET_COOLDOWN_MS } from "../../src/auth/password-reset.service";
import { PasswordResetService } from "../../src/auth/password-reset.service";
import { TEST_PASSWORD } from "../factories";
import { cookiesOf } from "../helpers/cookies";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const NEW_PASSWORD = "walrus-rides-a-bicycle-9";
const tokenOf = (link: string | undefined) => (link ?? "").split("#token=")[1] ?? "";

describe("password reset (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  beforeEach(() => t.mailer.clear());
  afterAll(async () => {
    await t.close();
  });

  const post = (path: string, body: object = {}) =>
    t.agent().post(`/api/v1/auth/password-reset/${path}`).send(body);
  const ask = (email: string) => post("request", { email });
  const confirm = (token: string, newPassword = NEW_PASSWORD) =>
    post("confirm", { token, newPassword });
  const login = (email: string, password: string) =>
    t.agent().post("/api/v1/auth/login").send({ email, password });
  /** Asks for a link and returns its token. */
  async function linkFor(email: string): Promise<string> {
    await ask(email);
    return tokenOf(t.mailer.lastLinkTo(email));
  }

  describe("asking for a link", () => {
    it("emails one link to an account's address and answers 202 with no body", async () => {
      const parent = await db.make.parent();
      const res = await ask(parent.email);
      expect(res.status).toBe(202);
      expect(res.text).toBe("");
      expect(t.mailer.to(parent.email)).toHaveLength(1);
      const link = t.mailer.lastLinkTo(parent.email) ?? "";
      expect(link.startsWith("http://localhost:3000/reset-password#token=")).toBe(true);
      expect(tokenOf(link)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    });

    it("stores only a hash, with a 30-minute expiry", async () => {
      const parent = await db.make.parent();
      const token = await linkFor(parent.email);
      const [row] = await db.prisma.passwordResetToken.findMany({ where: { parentId: parent.id } });
      expect(row?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(row?.tokenHash).not.toBe(token);
      expect(JSON.stringify(row)).not.toContain(token);
      const minutes = ((row?.expiresAt.getTime() ?? 0) - Date.now()) / 60_000;
      expect(minutes).toBeGreaterThan(29);
      expect(minutes).toBeLessThanOrEqual(30);
    });

    it("answers exactly the same for an address with no account, and sends and stores nothing", async () => {
      const parent = await db.make.parent();
      const known = await ask(parent.email);
      const unknown = await ask("nobody-here@example.test");
      expect([unknown.status, unknown.text]).toEqual([known.status, known.text]);
      for (const name of ["content-type", "content-length", "set-cookie"]) {
        expect(unknown.headers[name]).toEqual(known.headers[name]);
      }
      expect(t.mailer.to("nobody-here@example.test")).toHaveLength(0);
      expect(await db.prisma.passwordResetToken.count()).toBe(1);
    });

    it("ignores capitalisation and spaces in the address", async () => {
      const parent = await db.make.parent({ email: "mixed.case@example.test" });
      await ask("  MIXED.Case@Example.TEST ");
      expect(t.mailer.to(parent.email)).toHaveLength(1);
    });

    it("requires a valid address and the client header", async () => {
      expect((await post("request", { email: "not-an-email" })).status).toBe(400);
      expect((await post("request", {})).status).toBe(400);
      expect(
        (await t.request().post("/api/v1/auth/password-reset/request").send({ email: "a@b.test" }))
          .status,
      ).toBe(403);
      expect(t.mailer.sent).toHaveLength(0);
    });

    it("a second request within a minute sends nothing new (no flooding), but still answers 202", async () => {
      const parent = await db.make.parent();
      await ask(parent.email);
      expect((await ask(parent.email)).status).toBe(202);
      expect(t.mailer.to(parent.email)).toHaveLength(1);
      expect(await db.prisma.passwordResetToken.count()).toBe(1);
    });

    it("after the minute a new request replaces the link: only the newest works", async () => {
      const parent = await db.make.parent();
      const first = await linkFor(parent.email);
      await db.prisma.passwordResetToken.updateMany({
        data: { createdAt: new Date(Date.now() - RESET_COOLDOWN_MS - 1000) },
      });
      t.mailer.clear();
      const second = await linkFor(parent.email);
      expect(second).not.toBe(first);
      expect(await db.prisma.passwordResetToken.count()).toBe(1);
      expect((await confirm(first)).status).toBe(400);
      expect((await confirm(second)).status).toBe(204);
    });

    it("still answers 202 when the mail server fails, and says nothing about it", async () => {
      const parent = await db.make.parent();
      const original = t.mailer.send.bind(t.mailer);
      t.mailer.send = () => Promise.reject(new Error("SMTP down"));
      try {
        const res = await ask(parent.email);
        expect(res.status).toBe(202);
        expect(res.text).toBe("");
      } finally {
        t.mailer.send = original;
      }
    });

    it("the email contains no password, hash or name", async () => {
      const parent = await db.make.parent({ displayName: "Zebediah" });
      await ask(parent.email);
      const message = t.mailer.last();
      expect((message?.text ?? "") + (message?.html ?? "")).not.toMatch(
        /Zebediah|argon2|test-only/,
      );
    });
  });

  describe("using a link", () => {
    it("sets the new password once: old password stops, new works, no automatic sign-in", async () => {
      const parent = await db.make.parent();
      const token = await linkFor(parent.email);
      const res = await confirm(token);
      expect(res.status).toBe(204);
      expect(res.headers["set-cookie"]).toBeUndefined();
      expect((await login(parent.email, TEST_PASSWORD)).status).toBe(401);
      expect((await login(parent.email, NEW_PASSWORD)).status).toBe(200);
      const row = await db.prisma.parent.findUniqueOrThrow({ where: { id: parent.id } });
      expect(row.passwordHash).toContain("m=19456,t=2,p=1");
    });

    it("works only once", async () => {
      const parent = await db.make.parent();
      const token = await linkFor(parent.email);
      expect((await confirm(token)).status).toBe(204);
      const again = await confirm(token, "another-fresh-passphrase-7");
      expect(again.status).toBe(400);
      expect(again.body.details[0]).toMatchObject({ field: "token" });
      expect((await login(parent.email, NEW_PASSWORD)).status).toBe(200); // second use changed nothing
    });

    it("two simultaneous uses: exactly one wins", async () => {
      const parent = await db.make.parent();
      const token = await linkFor(parent.email);
      const results = await Promise.all([
        confirm(token, "first-winner-passphrase-1"),
        confirm(token, "second-winner-passphrase-2"),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([204, 400]);
    });

    it("ends every session of the parent", async () => {
      const parent = await db.make.parent();
      const signedIn = cookiesOf(await login(parent.email, TEST_PASSWORD));
      const token = await linkFor(parent.email);
      await confirm(token);
      const refresh = await t
        .request()
        .post("/api/v1/auth/refresh")
        .set("X-LS-Client", "web")
        .set("Cookie", `${REFRESH_COOKIE}=${signedIn[REFRESH_COOKIE]?.value}`);
      expect(refresh.status).toBe(401);
      expect(
        (await db.prisma.refreshSession.findMany({ where: { parentId: parent.id } })).every(
          (s) => s.revokedAt,
        ),
      ).toBe(true);
    });

    it("lifts a sign-in pause (the parent is not locked out of their own reset)", async () => {
      const parent = await db.make.parent();
      for (let i = 0; i < 5; i++) await login(parent.email, `wrong-${i}`);
      expect((await login(parent.email, TEST_PASSWORD)).status).toBe(429);
      await confirm(await linkFor(parent.email));
      expect((await login(parent.email, NEW_PASSWORD)).status).toBe(200);
    });

    it("an unknown, empty-ish, used or expired link is always the same 400 on 'token'", async () => {
      const parent = await db.make.parent();
      const expired = await linkFor(parent.email);
      await db.prisma.passwordResetToken.updateMany({
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      const responses = [
        await confirm(expired),
        await confirm("this-token-was-never-issued-by-anyone"),
        await confirm("x".repeat(43)),
      ];
      for (const res of responses) {
        expect(res.status).toBe(400);
        expect(res.body.details).toEqual([
          {
            field: "token",
            message: "This reset link is not valid or has expired. Please ask for a new one.",
          },
        ]);
      }
      expect((await login(parent.email, TEST_PASSWORD)).status).toBe(200); // nothing changed
    });

    it("rejects malformed bodies", async () => {
      expect((await post("confirm", {})).status).toBe(400);
      expect((await post("confirm", { token: "short", newPassword: NEW_PASSWORD })).status).toBe(
        400,
      );
      expect((await post("confirm", { token: "t".repeat(43), newPassword: 12345 })).status).toBe(
        400,
      );
      expect(
        (await post("confirm", { token: "t".repeat(43), newPassword: NEW_PASSWORD, extra: 1 }))
          .status,
      ).toBe(400);
    });

    it("a weak or personal new password is refused WITHOUT using up the link", async () => {
      const parent = await db.make.parent({ email: "biscuit.cat@example.test" });
      const token = await linkFor(parent.email);
      for (const newPassword of ["password123", "x7Qp-2mZk", "biscuit.cat@example.test"]) {
        const res = await confirm(token, newPassword);
        expect([newPassword, res.status]).toEqual([newPassword, 400]);
        expect(res.body.details.map((d: { field: string }) => d.field)).toContain("newPassword");
      }
      expect((await confirm(token)).status).toBe(204); // the link still works
    });

    it("does not touch another parent's account", async () => {
      const parent = await db.make.parent();
      const other = await db.make.parent();
      await confirm(await linkFor(parent.email));
      expect((await login(other.email, TEST_PASSWORD)).status).toBe(200);
    });

    it("never echoes the token or the new password", async () => {
      const parent = await db.make.parent();
      const token = await linkFor(parent.email);
      const res = await confirm(token, "password123");
      expect(JSON.stringify(res.body)).not.toMatch(new RegExp(`${token}|password123`));
    });
  });

  it("housekeeping removes expired links and keeps current ones", async () => {
    const parent = await db.make.parent();
    const other = await db.make.parent();
    await linkFor(parent.email);
    await linkFor(other.email);
    await db.prisma.passwordResetToken.updateMany({
      where: { parentId: parent.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(await t.app.get(PasswordResetService).deleteExpired()).toBe(1);
    expect(await db.prisma.passwordResetToken.count()).toBe(1);
  });

  it("is rate limited per address: 5 requests and 10 confirmations a minute, with Retry-After", async () => {
    const strict = await createTestApp({ env: { RATE_LIMIT_SCALE: "1" } });
    try {
      const p = (path: string, body: object) =>
        strict.agent().post(`/api/v1/auth/password-reset/${path}`).send(body);
      for (let i = 0; i < 5; i++)
        expect((await p("request", { email: `x${i}@example.test` })).status).toBe(202);
      const limited = await p("request", { email: "x6@example.test" });
      expect(limited.status).toBe(429);
      expect(limited.headers["retry-after"]).toBeDefined();
      for (let i = 0; i < 10; i++)
        expect(
          (await p("confirm", { token: "t".repeat(43), newPassword: NEW_PASSWORD })).status,
        ).toBe(400);
      expect(
        (await p("confirm", { token: "t".repeat(43), newPassword: NEW_PASSWORD })).status,
      ).toBe(429);
    } finally {
      await strict.close();
    }
  });

  // Security review (TKT-080).
  it("a link asked for before the password was changed no longer works", async () => {
    const parent = await db.make.parent();
    const token = await linkFor(parent.email);
    const signedIn = await t.loginAs(parent);
    const changed = await signedIn
      .post("/api/v1/me/change-password")
      .send({ currentPassword: TEST_PASSWORD, newPassword: "otters-juggle-green-apples-7" });
    expect(changed.status).toBe(204);

    const res = await confirm(token);

    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe("token");
    expect((await login(parent.email, "otters-juggle-green-apples-7")).status).toBe(200);
    expect((await login(parent.email, NEW_PASSWORD)).status).toBe(401);
  });
});

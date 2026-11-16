import { createHmac } from "node:crypto";

import { Controller, Get, Post, Req } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import type { Request } from "express";
import type { Response as SuperResponse } from "supertest";

import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  JWT_AUDIENCE,
  JWT_ISSUER,
  REFRESH_COOKIE,
  REFRESH_TTL_MS,
} from "../../src/auth/auth.constants";
import { type AuthenticatedParent, CurrentParent } from "../../src/auth/current-parent.decorator";
import { SessionsService } from "../../src/auth/sessions.service";
import { TEST_PASSWORD } from "../factories";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

/** A protected route (no @Public), to prove the global guard and the access token work. */
@Controller("probe")
class ProbeController {
  @Get("whoami")
  whoami(@CurrentParent() parent: AuthenticatedParent, @Req() req: Request) {
    return { id: parent.id, cookieNames: Object.keys(req.cookies ?? {}).sort() };
  }

  @Post("write")
  write() {
    return { ok: true };
  }
}

interface ParsedCookie {
  value: string;
  attributes: string[];
  raw: string;
}

/** Reads the Set-Cookie headers of a response into name -> cookie. */
function cookiesOf(res: SuperResponse): Record<string, ParsedCookie> {
  const headers = (res.headers["set-cookie"] as unknown as string[] | undefined) ?? [];
  const result: Record<string, ParsedCookie> = {};
  for (const raw of headers) {
    const [pair = "", ...attributes] = raw.split(";").map((part) => part.trim());
    const eq = pair.indexOf("=");
    result[pair.slice(0, eq)] = { value: pair.slice(eq + 1), attributes, raw };
  }
  return result;
}

const hasAttribute = (cookie: ParsedCookie | undefined, name: string) =>
  cookie?.attributes.some((a) => a.toLowerCase() === name.toLowerCase()) ?? false;
const attribute = (cookie: ParsedCookie | undefined, name: string) =>
  cookie?.attributes
    .find((a) => a.toLowerCase().startsWith(`${name.toLowerCase()}=`))
    ?.split("=")[1];
const isCleared = (cookie: ParsedCookie | undefined) =>
  !!cookie && cookie.value === "" && /expires=thu, 01 jan 1970/i.test(cookie.raw);

const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

describe("sessions: login, refresh, logout (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp({ controllers: [ProbeController] });
  });
  afterAll(async () => {
    await t.close();
  });

  /** A request with no cookie jar, optionally carrying specific cookies. */
  const bare = (
    path: string,
    cookies: Record<string, string> = {},
    method: "post" | "get" = "post",
  ) => {
    const req = t.request()[method](path).set("X-LS-Client", "web");
    const header = Object.entries(cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
    return header ? req.set("Cookie", header) : req;
  };
  const login = (email: string, password = TEST_PASSWORD) =>
    t.agent().post("/api/v1/auth/login").send({ email, password });
  const rows = (parentId: string) =>
    db.prisma.refreshSession.findMany({ where: { parentId }, orderBy: { createdAt: "asc" } });

  describe("login", () => {
    it("signs in with the right password: parent in the body, tokens only in httpOnly cookies", async () => {
      const parent = await db.make.parent();
      const res = await login(parent.email);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        id: parent.id,
        email: parent.email,
        displayName: parent.displayName,
        createdAt: parent.createdAt.toISOString(),
      });

      const cookies = cookiesOf(res);
      expect(Object.keys(cookies).sort()).toEqual([ACCESS_COOKIE, REFRESH_COOKIE]);
      const text = JSON.stringify(res.body);
      expect(text).not.toContain(cookies[ACCESS_COOKIE]?.value);
      expect(text).not.toContain(cookies[REFRESH_COOKIE]?.value);
      expect(text.toLowerCase()).not.toMatch(/token|hash|password/);
    });

    it("sets cookies httpOnly, SameSite=Lax, with the right paths and lifetimes (not Secure in tests)", async () => {
      const parent = await db.make.parent();
      const cookies = cookiesOf(await login(parent.email));
      const at = cookies[ACCESS_COOKIE];
      const rt = cookies[REFRESH_COOKIE];

      for (const cookie of [at, rt]) {
        expect(hasAttribute(cookie, "HttpOnly")).toBe(true);
        expect(attribute(cookie, "SameSite")).toBe("Lax");
        expect(hasAttribute(cookie, "Secure")).toBe(false);
        expect(attribute(cookie, "Domain")).toBeUndefined();
      }
      expect(attribute(at, "Path")).toBe("/");
      expect(attribute(at, "Max-Age")).toBe(String(ACCESS_TTL_SECONDS));
      expect(attribute(rt, "Path")).toBe("/api/v1/auth");
      expect(attribute(rt, "Max-Age")).toBe(String(REFRESH_TTL_MS / 1000));
    });

    it("marks the cookies Secure when COOKIE_SECURE is on", async () => {
      const secure = await createTestApp({ env: { COOKIE_SECURE: "true" } });
      try {
        const parent = await db.make.parent();
        const res = await secure
          .agent()
          .post("/api/v1/auth/login")
          .send({ email: parent.email, password: TEST_PASSWORD });
        expect(res.status).toBe(200);
        for (const cookie of Object.values(cookiesOf(res)))
          expect(hasAttribute(cookie, "Secure")).toBe(true);
      } finally {
        await secure.close();
      }
    });

    it("stores only a hash of the refresh token, never the token", async () => {
      const parent = await db.make.parent();
      const cookies = cookiesOf(await login(parent.email));
      const token = cookies[REFRESH_COOKIE]?.value ?? "";
      const [session] = await rows(parent.id);
      expect(session?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(session?.tokenHash).not.toBe(token);
      expect(JSON.stringify(session)).not.toContain(token);
      const expiresIn = (session?.expiresAt.getTime() ?? 0) - Date.now();
      expect(expiresIn).toBeGreaterThan(REFRESH_TTL_MS - 60_000);
      expect(expiresIn).toBeLessThanOrEqual(REFRESH_TTL_MS);
    });

    it("ignores capitalisation and spaces in the email", async () => {
      await db.make.parent({ email: "ada.login@example.test" });
      expect((await login("  ADA.Login@Example.TEST ")).status).toBe(200);
    });

    it("gives the same answer for a wrong password and an unknown email (no account hunting)", async () => {
      const parent = await db.make.parent();
      const wrong = await login(parent.email, "definitely-not-the-password");
      const unknown = await login("nobody-here@example.test");

      for (const res of [wrong, unknown]) {
        expect(res.status).toBe(401);
        expect(res.body).toMatchObject({
          statusCode: 401,
          code: "INVALID_CREDENTIALS",
          message: "Incorrect email or password",
        });
        expect(res.headers["set-cookie"]).toBeUndefined();
      }
      const strip = (body: Record<string, unknown>) => ({ ...body, requestId: undefined });
      expect(strip(wrong.body as Record<string, unknown>)).toEqual(
        strip(unknown.body as Record<string, unknown>),
      );
      expect(await db.prisma.refreshSession.count()).toBe(0);
    });

    it("takes about as long for an unknown email as for a wrong password", async () => {
      const parent = await db.make.parent();
      const time = async (email: string) => {
        const start = performance.now();
        await login(email, "definitely-not-the-password");
        return performance.now() - start;
      };
      await time(parent.email); // warm up (the dummy hash is created on first use)
      await time("nobody@example.test");
      const wrong = await time(parent.email);
      const unknown = await time("someone-else@example.test");
      // Both are dominated by one password hash; skipping it would make "unknown" many times faster.
      expect(unknown).toBeGreaterThan(wrong * 0.3);
    });

    it("lets an account with a weak or old password log in (strength rules apply only at registration)", async () => {
      const weakHash = await argon2.hash("password", {
        type: argon2.argon2id,
        memoryCost: 8,
        timeCost: 1,
        parallelism: 1,
      });
      const parent = await db.make.parent({ passwordHash: weakHash });
      expect((await login(parent.email, "password")).status).toBe(200);
    });

    it("upgrades an old, weaker hash to today's settings after a successful login", async () => {
      const parent = await db.make.parent(); // factory hashes are deliberately cheap
      expect(parent.passwordHash).toContain("m=8,t=1");
      await login(parent.email);
      const after = await db.prisma.parent.findUniqueOrThrow({ where: { id: parent.id } });
      expect(after.passwordHash).toContain("$argon2id$v=19$m=19456,t=2,p=1$");
      expect(await argon2.verify(after.passwordHash, TEST_PASSWORD)).toBe(true);
    });

    it("does not upgrade the hash after a failed login", async () => {
      const parent = await db.make.parent();
      await login(parent.email, "wrong-wrong-wrong");
      const after = await db.prisma.parent.findUniqueOrThrow({ where: { id: parent.id } });
      expect(after.passwordHash).toBe(parent.passwordHash);
    });

    it("rejects missing or non-text fields with 400 and creates no session", async () => {
      for (const payload of [
        {},
        { email: "a@example.test" },
        { password: "x" },
        { email: 5, password: "x" },
        { email: "not-an-email", password: "x" },
        { email: "a@example.test", password: "" },
      ]) {
        const res = await t.agent().post("/api/v1/auth/login").send(payload);
        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({ code: "VALIDATION_FAILED" });
      }
      expect(await db.prisma.refreshSession.count()).toBe(0);
    });

    it("each login starts its own session family", async () => {
      const parent = await db.make.parent();
      await login(parent.email);
      await login(parent.email);
      const sessions = await rows(parent.id);
      expect(sessions).toHaveLength(2);
      expect(sessions[0]?.familyId).not.toBe(sessions[1]?.familyId);
    });
  });

  describe("the client header (CSRF defence)", () => {
    it("is required on every state-changing request, including login, register, refresh and logout", async () => {
      const parent = await db.make.parent();
      const without = (path: string, body: object = {}) => t.request().post(path).send(body);
      for (const [path, body] of [
        ["/api/v1/auth/login", { email: parent.email, password: TEST_PASSWORD }],
        ["/api/v1/auth/register", {}],
        ["/api/v1/auth/refresh", {}],
        ["/api/v1/auth/logout", {}],
        ["/api/v1/probe/write", {}],
      ] as const) {
        const res = await without(path, body);
        expect(res.status).toBe(403);
        expect(res.body).toMatchObject({
          code: "FORBIDDEN",
          message: "Missing or invalid client header",
        });
      }
      expect(await db.prisma.refreshSession.count()).toBe(0);
    });

    it("must have the exact value", async () => {
      const parent = await db.make.parent();
      const res = await t
        .request()
        .post("/api/v1/auth/login")
        .set("X-LS-Client", "curl")
        .send({ email: parent.email, password: TEST_PASSWORD });
      expect(res.status).toBe(403);
    });

    it("is not needed for reads", async () => {
      expect((await t.request().get("/api/v1/health")).status).toBe(200);
    });

    it("is checked before the login, so a forged cross-site request learns nothing", async () => {
      const res = await t.request().post("/api/v1/probe/write").send({});
      expect(res.status).toBe(403); // not 401: the header is checked first
    });
  });

  describe("protected routes and the access token", () => {
    it("need a login: no cookie is a 401 UNAUTHENTICATED", async () => {
      const res = await t.request().get("/api/v1/probe/whoami");
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ statusCode: 401, code: "UNAUTHENTICATED" });
    });

    it("accept a logged-in parent and know who it is", async () => {
      const parent = await db.make.parent();
      const agent = await t.loginAs(parent);
      const res = await agent.get("/api/v1/probe/whoami");
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(parent.id);
    });

    it("never receive the refresh cookie (it is scoped to the auth endpoints)", async () => {
      const parent = await db.make.parent();
      const agent = await t.loginAs(parent);
      const res = await agent.get("/api/v1/probe/whoami");
      expect(res.body.cookieNames).toEqual([ACCESS_COOKIE]);
    });

    it("health stays public", async () => {
      expect((await t.request().get("/api/v1/health")).status).toBe(200);
      expect((await t.request().get("/api/v1/health/ready")).status).toBe(200);
    });

    it("reject an expired access token with 401", async () => {
      const parent = await db.make.parent();
      const jwt = t.app.get(JwtService);
      const expired = await jwt.signAsync({ sub: parent.id, typ: "access" }, { expiresIn: -30 });
      const res = await bare("/api/v1/probe/whoami", { [ACCESS_COOKIE]: expired }, "get");
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ code: "UNAUTHENTICATED" });
    });

    it("reject a token signed with another secret", async () => {
      const parent = await db.make.parent();
      const other = new JwtService({
        secret: "a-completely-different-secret-of-enough-length-99",
        signOptions: { issuer: JWT_ISSUER, audience: JWT_AUDIENCE, expiresIn: 600 },
      });
      const forged = await other.signAsync({ sub: parent.id, typ: "access" });
      expect((await bare("/api/v1/probe/whoami", { [ACCESS_COOKIE]: forged }, "get")).status).toBe(
        401,
      );
    });

    it('reject an unsigned ("none") token and a tampered token', async () => {
      const parent = await db.make.parent();
      const claims = {
        sub: parent.id,
        typ: "access",
        iss: JWT_ISSUER,
        aud: JWT_AUDIENCE,
        iat: 1,
        exp: 9_999_999_999,
      };
      const unsigned = `${b64({ alg: "none", typ: "JWT" })}.${b64(claims)}.`;
      expect(
        (await bare("/api/v1/probe/whoami", { [ACCESS_COOKIE]: unsigned }, "get")).status,
      ).toBe(401);

      const good = (await cookiesOf(await login(parent.email))[ACCESS_COOKIE]?.value) ?? "";
      const [h, , s] = good.split(".");
      const forged = `${h}.${b64({ ...claims, sub: "11111111-1111-1111-1111-111111111111" })}.${s}`;
      expect((await bare("/api/v1/probe/whoami", { [ACCESS_COOKIE]: forged }, "get")).status).toBe(
        401,
      );
    });

    it("do not accept a refresh token as an access token, or a bearer header", async () => {
      const parent = await db.make.parent();
      const cookies = cookiesOf(await login(parent.email));
      const refresh = cookies[REFRESH_COOKIE]?.value ?? "";
      const access = cookies[ACCESS_COOKIE]?.value ?? "";
      expect((await bare("/api/v1/probe/whoami", { [ACCESS_COOKIE]: refresh }, "get")).status).toBe(
        401,
      );
      const bearer = await t
        .request()
        .get("/api/v1/probe/whoami")
        .set("Authorization", `Bearer ${access}`);
      expect(bearer.status).toBe(401);
    });

    it("a token with an unexpected shape signed with the right secret is still refused", async () => {
      const parent = await db.make.parent();
      const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: parent.id, typ: "refresh", iss: JWT_ISSUER, aud: JWT_AUDIENCE, exp: 9_999_999_999 })}`;
      const token = `${body}.${createHmac("sha256", "test-only-secret-value-that-is-long-enough-1234").update(body).digest("base64url")}`;
      expect((await bare("/api/v1/probe/whoami", { [ACCESS_COOKIE]: token }, "get")).status).toBe(
        401,
      );
    });
  });

  describe("refresh", () => {
    it("rotates: a new token pair is issued and the old refresh token is retired", async () => {
      const parent = await db.make.parent();
      const first = cookiesOf(await login(parent.email));
      const oldRefresh = first[REFRESH_COOKIE]?.value ?? "";

      const res = await bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: oldRefresh });
      expect(res.status).toBe(204);
      expect(res.text).toBe("");
      const next = cookiesOf(res);
      expect(next[REFRESH_COOKIE]?.value).toBeTruthy();
      expect(next[REFRESH_COOKIE]?.value).not.toBe(oldRefresh);
      expect(next[ACCESS_COOKIE]?.value).toBeTruthy();
      expect(attribute(next[REFRESH_COOKIE], "Path")).toBe("/api/v1/auth");
      expect(hasAttribute(next[REFRESH_COOKIE], "HttpOnly")).toBe(true);

      const [oldRow, newRow] = await rows(parent.id);
      expect(oldRow?.revokedAt).not.toBeNull();
      expect(newRow?.revokedAt).toBeNull();
      expect(newRow?.familyId).toBe(oldRow?.familyId);
    });

    it("slides the expiry: each refresh starts a fresh 30 days", async () => {
      const parent = await db.make.parent();
      const first = cookiesOf(await login(parent.email));
      const [row0] = await rows(parent.id);
      // pretend the session is already 20 days old
      await db.prisma.refreshSession.update({
        where: { id: row0?.id ?? "" },
        data: { expiresAt: new Date(Date.now() + 10 * 24 * 3600 * 1000) },
      });
      await bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: first[REFRESH_COOKIE]?.value ?? "" });
      const [, row1] = await rows(parent.id);
      expect((row1?.expiresAt.getTime() ?? 0) - Date.now()).toBeGreaterThan(
        REFRESH_TTL_MS - 60_000,
      );
    });

    it("the new access token works", async () => {
      const parent = await db.make.parent();
      const first = cookiesOf(await login(parent.email));
      const res = await bare("/api/v1/auth/refresh", {
        [REFRESH_COOKIE]: first[REFRESH_COOKIE]?.value ?? "",
      });
      const access = cookiesOf(res)[ACCESS_COOKIE]?.value ?? "";
      const who = await bare("/api/v1/probe/whoami", { [ACCESS_COOKIE]: access }, "get");
      expect(who.status).toBe(200);
      expect(who.body.id).toBe(parent.id);
    });

    it("works without any access token (it has usually expired by then)", async () => {
      const parent = await db.make.parent();
      const first = cookiesOf(await login(parent.email));
      const res = await bare("/api/v1/auth/refresh", {
        [REFRESH_COOKIE]: first[REFRESH_COOKIE]?.value ?? "",
      });
      expect(res.status).toBe(204);
    });

    it("works through a cookie-keeping agent, which is how a browser calls it", async () => {
      const parent = await db.make.parent();
      const agent = await t.loginAs(parent);
      expect((await agent.post("/api/v1/auth/refresh")).status).toBe(204);
      expect((await agent.post("/api/v1/auth/refresh")).status).toBe(204); // and again with the new token
      expect((await agent.get("/api/v1/probe/whoami")).status).toBe(200);
    });

    it("REUSE DETECTION: presenting a retired token revokes the whole family, including the newest token", async () => {
      const parent = await db.make.parent();
      const first = cookiesOf(await login(parent.email));
      const stolen = first[REFRESH_COOKIE]?.value ?? "";
      const second = cookiesOf(await bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: stolen }));
      const legit = second[REFRESH_COOKIE]?.value ?? "";

      // The thief (or the parent, with a stale tab) presents the old token again.
      const replay = await bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: stolen });
      expect(replay.status).toBe(401);
      expect(replay.body).toMatchObject({ code: "UNAUTHENTICATED" });

      // Now the legitimate newest token is dead too: everyone must log in again.
      expect((await bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: legit })).status).toBe(401);
      const all = await rows(parent.id);
      expect(all.every((row) => row.revokedAt !== null)).toBe(true);
    });

    it("reuse in one family does not affect the parent's other sessions", async () => {
      const parent = await db.make.parent();
      const deviceA = cookiesOf(await login(parent.email));
      const deviceB = cookiesOf(await login(parent.email));
      const a1 = deviceA[REFRESH_COOKIE]?.value ?? "";
      await bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: a1 });
      await bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: a1 }); // reuse on device A
      expect(
        (
          await bare("/api/v1/auth/refresh", {
            [REFRESH_COOKIE]: deviceB[REFRESH_COOKIE]?.value ?? "",
          })
        ).status,
      ).toBe(204);
    });

    it("two simultaneous refreshes with the same token: exactly one wins, and the family is revoked", async () => {
      const parent = await db.make.parent();
      const token = cookiesOf(await login(parent.email))[REFRESH_COOKIE]?.value ?? "";
      const results = await Promise.all([
        bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: token }),
        bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: token }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([204, 401]);
      const winner = results.find((r) => r.status === 204);
      const winnerToken = cookiesOf(winner as SuperResponse)[REFRESH_COOKIE]?.value ?? "";
      // The loser looked like a reuse, so even the winner's new token no longer works (strict, ADR-039).
      expect((await bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: winnerToken })).status).toBe(
        401,
      );
    });

    it.each([
      ["no cookie", {}],
      ["an unknown token", { [REFRESH_COOKIE]: "this-token-was-never-issued" }],
      ["an empty cookie", { [REFRESH_COOKIE]: "" }],
      ["an access token in the refresh cookie", { [REFRESH_COOKIE]: "a.b.c" }],
    ])("answers 401 and clears the cookies for %s", async (_name, cookies) => {
      const res = await bare("/api/v1/auth/refresh", cookies);
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ code: "UNAUTHENTICATED" });
      const cleared = cookiesOf(res);
      expect(isCleared(cleared[ACCESS_COOKIE])).toBe(true);
      expect(isCleared(cleared[REFRESH_COOKIE])).toBe(true);
    });

    it("refuses an expired session", async () => {
      const parent = await db.make.parent();
      const token = cookiesOf(await login(parent.email))[REFRESH_COOKIE]?.value ?? "";
      await db.prisma.refreshSession.updateMany({
        where: { parentId: parent.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      expect((await bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: token })).status).toBe(401);
    });

    it("refuses a token whose parent no longer exists", async () => {
      const parent = await db.make.parent();
      const token = cookiesOf(await login(parent.email))[REFRESH_COOKIE]?.value ?? "";
      await db.prisma.parent.delete({ where: { id: parent.id } });
      expect(await db.prisma.refreshSession.count()).toBe(0); // sessions go with the parent
      expect((await bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: token })).status).toBe(401);
    });
  });

  describe("logout", () => {
    it("revokes the session, clears both cookies, and the refresh token stops working", async () => {
      const parent = await db.make.parent();
      const cookies = cookiesOf(await login(parent.email));
      const refresh = cookies[REFRESH_COOKIE]?.value ?? "";

      const res = await bare("/api/v1/auth/logout", { [REFRESH_COOKIE]: refresh });
      expect(res.status).toBe(204);
      const cleared = cookiesOf(res);
      expect(isCleared(cleared[ACCESS_COOKIE])).toBe(true);
      expect(isCleared(cleared[REFRESH_COOKIE])).toBe(true);
      expect(attribute(cleared[REFRESH_COOKIE], "Path")).toBe("/api/v1/auth");
      expect(attribute(cleared[ACCESS_COOKIE], "Path")).toBe("/");

      expect((await rows(parent.id)).every((row) => row.revokedAt !== null)).toBe(true);
      expect((await bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: refresh })).status).toBe(401);
    });

    it("ends the whole chain, even after several refreshes", async () => {
      const parent = await db.make.parent();
      const agent = await t.loginAs(parent);
      await agent.post("/api/v1/auth/refresh");
      await agent.post("/api/v1/auth/refresh");
      expect((await agent.post("/api/v1/auth/logout")).status).toBe(204);
      expect((await rows(parent.id)).every((row) => row.revokedAt !== null)).toBe(true);
      expect((await agent.post("/api/v1/auth/refresh")).status).toBe(401);
    });

    it("leaves the parent's other sessions alone", async () => {
      const parent = await db.make.parent();
      const a = cookiesOf(await login(parent.email));
      const b = cookiesOf(await login(parent.email));
      await bare("/api/v1/auth/logout", { [REFRESH_COOKIE]: a[REFRESH_COOKIE]?.value ?? "" });
      expect(
        (await bare("/api/v1/auth/refresh", { [REFRESH_COOKIE]: b[REFRESH_COOKIE]?.value ?? "" }))
          .status,
      ).toBe(204);
    });

    it("always succeeds: with no cookies, a garbage token, or an expired access token", async () => {
      expect((await bare("/api/v1/auth/logout")).status).toBe(204);
      expect((await bare("/api/v1/auth/logout", { [REFRESH_COOKIE]: "garbage" })).status).toBe(204);
      const parent = await db.make.parent();
      const expired = await t.app
        .get(JwtService)
        .signAsync({ sub: parent.id, typ: "access" }, { expiresIn: -30 });
      expect((await bare("/api/v1/auth/logout", { [ACCESS_COOKIE]: expired })).status).toBe(204);
    });

    it("documents a known limit: an access token already issued works until it expires (at most 15 minutes)", async () => {
      const parent = await db.make.parent();
      const cookies = cookiesOf(await login(parent.email));
      const access = cookies[ACCESS_COOKIE]?.value ?? "";
      await bare("/api/v1/auth/logout", { [REFRESH_COOKIE]: cookies[REFRESH_COOKIE]?.value ?? "" });
      // See ADR-039: the access token is checked without a database lookup.
      expect((await bare("/api/v1/probe/whoami", { [ACCESS_COOKIE]: access }, "get")).status).toBe(
        200,
      );
    });
  });

  describe("registration signs the parent in", () => {
    it("sets the session cookies and the new parent can use a protected route", async () => {
      const res = await t
        .agent()
        .post("/api/v1/auth/register")
        .send({
          email: "new.parent@example.test",
          password: "purple-giraffe-eats-pancakes",
          displayName: "New Parent",
          consent: {
            privacyNoticeVersion: "2026-11-01",
            termsVersion: "2026-11-01",
            parentalConsent: true,
          },
        });
      expect(res.status).toBe(201);
      const cookies = cookiesOf(res);
      expect(Object.keys(cookies).sort()).toEqual([ACCESS_COOKIE, REFRESH_COOKIE]);
      expect(JSON.stringify(res.body)).not.toContain(cookies[ACCESS_COOKIE]?.value);

      const who = await bare(
        "/api/v1/probe/whoami",
        { [ACCESS_COOKIE]: cookies[ACCESS_COOKIE]?.value ?? "" },
        "get",
      );
      expect(who.status).toBe(200);
      expect(who.body.id).toBe(res.body.id);
      expect(await db.prisma.refreshSession.count()).toBe(1);
    });

    it("a failed registration sets no cookies and starts no session", async () => {
      const bad = await t.agent().post("/api/v1/auth/register").send({ email: "x" });
      expect(bad.status).toBe(400);
      expect(bad.headers["set-cookie"]).toBeUndefined();
      expect(await db.prisma.refreshSession.count()).toBe(0);
    });
  });

  describe("cleanup of expired sessions", () => {
    it("removes sessions past their 30 days, and keeps revoked ones that have not expired yet", async () => {
      const parent = await db.make.parent();
      const make = (hash: string, expiresAt: Date, revokedAt: Date | null) =>
        db.prisma.refreshSession.create({
          data: {
            parentId: parent.id,
            familyId: crypto.randomUUID(),
            tokenHash: hash.repeat(64).slice(0, 64),
            expiresAt,
            revokedAt,
          },
        });
      const day = 24 * 3600 * 1000;
      await make("a", new Date(Date.now() - day), null); // expired
      await make("b", new Date(Date.now() - day), new Date()); // expired and revoked
      const active = await make("c", new Date(Date.now() + day), null);
      const retired = await make("d", new Date(Date.now() + day), new Date()); // reuse detection needs this

      const removed = await t.app.get(SessionsService).deleteExpired();
      expect(removed).toBe(2);
      const left = (await rows(parent.id)).map((r) => r.id).sort();
      expect(left).toEqual([active.id, retired.id].sort());
    });

    it("does nothing when nothing has expired", async () => {
      const parent = await db.make.parent();
      await login(parent.email);
      expect(await t.app.get(SessionsService).deleteExpired()).toBe(0);
    });
  });

  describe("secrets", () => {
    it("no token or password appears in any auth response body or header other than the cookies themselves", async () => {
      const parent = await db.make.parent();
      const res = await login(parent.email);
      const cookies = cookiesOf(res);
      const bodyAndHeaders =
        JSON.stringify(res.body) + JSON.stringify({ ...res.headers, "set-cookie": undefined });
      expect(bodyAndHeaders).not.toContain(cookies[ACCESS_COOKIE]?.value);
      expect(bodyAndHeaders).not.toContain(cookies[REFRESH_COOKIE]?.value);
      expect(bodyAndHeaders).not.toContain(TEST_PASSWORD);
      expect(bodyAndHeaders).not.toContain("$argon2");
    });
  });
});

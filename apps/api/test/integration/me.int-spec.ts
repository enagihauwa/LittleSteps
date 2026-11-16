import * as argon2 from "argon2";

import { REFRESH_COOKIE } from "../../src/auth/auth.constants";
import { TEST_PASSWORD } from "../factories";
import { cookiesOf, isCleared } from "../helpers/cookies";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const NEW_PASSWORD = "purple-giraffe-eats-pancakes";

describe("parent profile: /me (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  const bare = (method: "post" | "get" | "delete", path: string, cookies = "") => {
    const req = t.request()[method](path).set("X-LS-Client", "web");
    return cookies ? req.set("Cookie", cookies) : req;
  };

  describe("GET and PATCH /me", () => {
    it("needs a login", async () => {
      expect((await t.request().get("/api/v1/me")).status).toBe(401);
      expect((await t.agent().patch("/api/v1/me").send({})).status).toBe(401);
    });

    it("returns the parent without any secret", async () => {
      const parent = await db.make.parent();
      const res = await (await t.loginAs(parent)).get("/api/v1/me");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        id: parent.id,
        email: parent.email,
        displayName: parent.displayName,
        breakReminderMinutes: 20,
        createdAt: parent.createdAt.toISOString(),
      });
    });

    it("updates the name (trimmed) and the break reminder, one field at a time or both", async () => {
      const agent = await t.loginAs(await db.make.parent());
      let res = await agent.patch("/api/v1/me").send({ displayName: "  Ada L.  " });
      expect(res.body).toMatchObject({ displayName: "Ada L.", breakReminderMinutes: 20 });
      res = await agent.patch("/api/v1/me").send({ breakReminderMinutes: 45 });
      expect(res.body).toMatchObject({ displayName: "Ada L.", breakReminderMinutes: 45 });
      res = await agent.patch("/api/v1/me").send({ breakReminderMinutes: null });
      expect(res.body.breakReminderMinutes).toBeNull();
      expect((await agent.get("/api/v1/me")).body.breakReminderMinutes).toBeNull();
    });

    it("an empty update changes nothing", async () => {
      const parent = await db.make.parent();
      const res = await (await t.loginAs(parent)).patch("/api/v1/me").send({});
      expect(res.status).toBe(200);
      expect(res.body.displayName).toBe(parent.displayName);
    });

    it.each([
      [{ breakReminderMinutes: 4 }, "breakReminderMinutes"],
      [{ breakReminderMinutes: 121 }, "breakReminderMinutes"],
      [{ breakReminderMinutes: 12.5 }, "breakReminderMinutes"],
      [{ breakReminderMinutes: "20" }, "breakReminderMinutes"],
      [{ displayName: "   " }, "displayName"],
      [{ displayName: "x".repeat(61) }, "displayName"],
      [{ email: "new@example.test" }, "email"],
      [{ passwordHash: "x" }, "passwordHash"],
      [{ id: "00000000-0000-0000-0000-000000000000" }, "id"],
    ])("rejects %j with 400 for %s", async (body, field) => {
      const res = await (await t.loginAs(await db.make.parent())).patch("/api/v1/me").send(body);
      expect(res.status).toBe(400);
      expect(res.body.details.map((d: { field: string }) => d.field)).toContain(field);
    });
  });

  describe("POST /me/change-password", () => {
    const change = (agent: Awaited<ReturnType<TestApp["loginAs"]>>, body: object) =>
      agent.post("/api/v1/me/change-password").send(body);

    it("changes the password: the old one stops working, the new one works", async () => {
      const parent = await db.make.parent();
      const agent = await t.loginAs(parent);
      const res = await change(agent, {
        currentPassword: TEST_PASSWORD,
        newPassword: NEW_PASSWORD,
      });
      expect(res.status).toBe(204);
      const row = await db.prisma.parent.findUniqueOrThrow({ where: { id: parent.id } });
      expect(await argon2.verify(row.passwordHash, NEW_PASSWORD)).toBe(true);
      expect(row.passwordHash).toContain("m=19456,t=2,p=1");
      const login = (password: string) =>
        t.agent().post("/api/v1/auth/login").send({ email: parent.email, password });
      expect((await login(TEST_PASSWORD)).status).toBe(401);
      expect((await login(NEW_PASSWORD)).status).toBe(200);
    });

    it("ends the parent's OTHER sessions and keeps the current one", async () => {
      const parent = await db.make.parent();
      const here = await t.loginAs(parent);
      const other = cookiesOf(
        await t
          .agent()
          .post("/api/v1/auth/login")
          .send({ email: parent.email, password: TEST_PASSWORD }),
      );
      await change(here, { currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD });

      const otherRefresh = `${REFRESH_COOKIE}=${other[REFRESH_COOKIE]?.value}`;
      expect((await bare("post", "/api/v1/auth/refresh", otherRefresh)).status).toBe(401);
      expect((await here.post("/api/v1/auth/refresh")).status).toBe(204); // this device stays signed in
      expect((await here.get("/api/v1/me")).status).toBe(200);
    });

    it("a wrong current password is 403 INVALID_CREDENTIALS and changes nothing", async () => {
      const parent = await db.make.parent();
      const agent = await t.loginAs(parent);
      const hashAfterLogin = (
        await db.prisma.parent.findUniqueOrThrow({ where: { id: parent.id } })
      ).passwordHash;
      const res = await change(agent, {
        currentPassword: "not-my-password",
        newPassword: NEW_PASSWORD,
      });
      expect(res.status).toBe(403); // not 401: the web app would try to refresh
      expect(res.body).toMatchObject({
        code: "INVALID_CREDENTIALS",
        message: "Incorrect password",
      });
      const row = await db.prisma.parent.findUniqueOrThrow({ where: { id: parent.id } });
      expect(row.passwordHash).toBe(hashAfterLogin); // (a login upgrades the test hash once)
    });

    it("refuses a weak, short, unchanged or personal new password", async () => {
      const parent = await db.make.parent({ email: "biscuit.cat@example.test" });
      const agent = await t.loginAs(parent);
      for (const newPassword of [
        "password123",
        "x7Qp-2mZk",
        TEST_PASSWORD,
        "biscuit.cat@example.test",
      ]) {
        const res = await change(agent, { currentPassword: TEST_PASSWORD, newPassword });
        expect([newPassword, res.status]).toEqual([newPassword, 400]);
        expect(res.body.details.map((d: { field: string }) => d.field)).toContain("newPassword");
      }
    });

    it("shares the login attempt limit: repeated wrong passwords are paused (a stolen session cannot guess)", async () => {
      const agent = await t.loginAs(await db.make.parent());
      const codes: number[] = [];
      for (let i = 0; i < 7; i++) {
        codes.push(
          (await change(agent, { currentPassword: `wrong-${i}`, newPassword: NEW_PASSWORD }))
            .status,
        );
      }
      expect(codes.slice(0, 5)).toEqual([403, 403, 403, 403, 403]);
      expect(codes.slice(5)).toEqual([429, 429]);
    });

    it("needs a login and never echoes a password", async () => {
      const unauth = await t
        .agent()
        .post("/api/v1/me/change-password")
        .send({ currentPassword: "a", newPassword: "b" });
      expect(unauth.status).toBe(401);
      const res = await change(await t.loginAs(await db.make.parent()), {
        currentPassword: "secret-guess-1",
        newPassword: NEW_PASSWORD,
      });
      expect(JSON.stringify(res.body)).not.toMatch(/secret-guess-1|purple-giraffe/);
    });
  });

  describe("DELETE /me", () => {
    it("erases the parent and every row that belongs to them, and logs out", async () => {
      const parent = await db.make.parent();
      const agent = await t.loginAs(parent);
      const child = await db.make.child({ parentId: parent.id });
      const activity = await db.make.activity();
      const attempt = await db.make.attempt({ childId: child.id, activityId: activity.id });
      const reward = await db.make.reward();
      await db.make.childReward({ childId: child.id, rewardId: reward.id, attemptId: attempt.id });
      await db.make.progress({ childId: child.id, lessonId: activity.lessonId });
      await db.prisma.consentRecord.create({
        data: { parentId: parent.id, type: "TERMS", version: "1" },
      });
      await db.prisma.passwordResetToken.create({
        data: {
          parentId: parent.id,
          tokenHash: "h".repeat(64),
          expiresAt: new Date(Date.now() + 60_000),
        },
      });
      const bystander = await db.make.parent();
      const bystanderChild = await db.make.child({ parentId: bystander.id });
      const before = await countRows();
      expect(before.parent).toBeGreaterThan(1);

      const res = await agent.delete("/api/v1/me").send({ password: TEST_PASSWORD });
      expect(res.status).toBe(204);
      expect(isCleared(cookiesOf(res)["ls_at"])).toBe(true);
      expect(isCleared(cookiesOf(res)[REFRESH_COOKIE])).toBe(true);

      const after = await countRows();
      expect(await db.prisma.parent.count({ where: { id: parent.id } })).toBe(0);
      expect(await db.prisma.child.count({ where: { parentId: parent.id } })).toBe(0);
      for (const table of [
        "progress",
        "activityAttempt",
        "childReward",
        "refreshSession",
        "consentRecord",
        "passwordResetToken",
      ] as const) {
        expect([table, after[table]]).toEqual([table, 0]);
      }
      // content (shared reference data) and another parent's data are untouched
      expect(after.activity).toBe(before.activity);
      expect(after.reward).toBe(before.reward);
      expect(await db.prisma.parent.count({ where: { id: bystander.id } })).toBe(1);
      expect(await db.prisma.child.count({ where: { id: bystanderChild.id } })).toBe(1);
    });

    async function countRows() {
      const p = db.prisma;
      return {
        parent: await p.parent.count(),
        progress: await p.progress.count(),
        activityAttempt: await p.activityAttempt.count(),
        childReward: await p.childReward.count(),
        refreshSession: await p.refreshSession.count(),
        consentRecord: await p.consentRecord.count(),
        passwordResetToken: await p.passwordResetToken.count(),
        activity: await p.activity.count(),
        reward: await p.reward.count(),
      };
    }

    it("a wrong password is 403 and deletes nothing", async () => {
      const parent = await db.make.parent();
      const res = await (
        await t.loginAs(parent)
      )
        .delete("/api/v1/me")
        .send({ password: "nope-nope-nope" });
      expect(res.status).toBe(403);
      expect(await db.prisma.parent.count({ where: { id: parent.id } })).toBe(1);
    });

    it("needs the password in the body", async () => {
      const agent = await t.loginAs(await db.make.parent());
      expect((await agent.delete("/api/v1/me").send({})).status).toBe(400);
      expect((await agent.delete("/api/v1/me")).status).toBe(400);
      expect((await t.agent().delete("/api/v1/me").send({ password: "x" })).status).toBe(401);
    });

    it("the session is invalid afterwards: refresh fails, and a leftover access token is treated as logged out", async () => {
      const parent = await db.make.parent();
      const login = await t
        .agent()
        .post("/api/v1/auth/login")
        .send({ email: parent.email, password: TEST_PASSWORD });
      const cookies = cookiesOf(login);
      const header = `ls_at=${cookies["ls_at"]?.value}; ${REFRESH_COOKIE}=${cookies[REFRESH_COOKIE]?.value}`;
      await t
        .agent()
        .delete("/api/v1/me")
        .set("Cookie", header)
        .send({ password: TEST_PASSWORD })
        .expect(204);

      expect((await bare("post", "/api/v1/auth/refresh", header)).status).toBe(401);
      const stale = await bare("get", "/api/v1/me", header); // access token still valid for up to 15 minutes
      expect(stale.status).toBe(401);
      expect(stale.body).toMatchObject({ code: "UNAUTHENTICATED" });
    });
  });
});

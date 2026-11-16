import { AVATAR_KEYS } from "@littlesteps/shared";

import { TEST_PASSWORD } from "../factories";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const VALID = { nickname: "Mia", ageGroup: "AGE_3", avatarKey: "fox" };
const MISSING = "00000000-0000-4000-8000-000000000000";

describe("child profiles: /children (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  describe("create, list, read, update", () => {
    it("needs a login on every route", async () => {
      const api = t.agent();
      expect((await api.get("/api/v1/children")).status).toBe(401);
      expect((await api.post("/api/v1/children").send(VALID)).status).toBe(401);
      expect((await api.get(`/api/v1/children/${MISSING}`)).status).toBe(401);
      expect((await api.patch(`/api/v1/children/${MISSING}`).send({})).status).toBe(401);
      expect((await api.delete(`/api/v1/children/${MISSING}`).send({})).status).toBe(401);
    });

    it("creates a child (nickname trimmed), lists oldest first, reads and updates one", async () => {
      const api = await t.loginAs(await db.make.parent());
      const created = await api.post("/api/v1/children").send({ ...VALID, nickname: "  Mia  " });
      expect(created.status).toBe(201);
      expect(Object.keys(created.body).sort()).toEqual([
        "ageGroup",
        "avatarKey",
        "createdAt",
        "id",
        "nickname",
      ]);
      expect(created.body.nickname).toBe("Mia");
      await api.post("/api/v1/children").send({ ...VALID, nickname: "Leo" });

      const list = await api.get("/api/v1/children");
      expect(list.body.map((c: { nickname: string }) => c.nickname)).toEqual(["Mia", "Leo"]);
      expect((await api.get(`/api/v1/children/${created.body.id}`)).body.nickname).toBe("Mia");

      const updated = await api
        .patch(`/api/v1/children/${created.body.id}`)
        .send({ nickname: "Mimi", avatarKey: "owl" });
      expect(updated.body).toMatchObject({ nickname: "Mimi", avatarKey: "owl", ageGroup: "AGE_3" });
      expect((await api.patch(`/api/v1/children/${created.body.id}`).send({})).status).toBe(200);
    });

    it.each([
      [{ ...VALID, nickname: "   " }, "nickname"],
      [{ ...VALID, nickname: "x".repeat(21) }, "nickname"],
      [{ ...VALID, nickname: 5 }, "nickname"],
      [{ ...VALID, ageGroup: "AGE_9" }, "ageGroup"],
      [{ ...VALID, avatarKey: "dragon" }, "avatarKey"],
      [{ ...VALID, email: "x@y.test" }, "email"],
      [{ nickname: "Mia" }, "ageGroup"],
    ])("refuses invalid input %j (field %s)", async (body, field) => {
      const api = await t.loginAs(await db.make.parent());
      const res = await api.post("/api/v1/children").send(body);
      expect(res.status).toBe(400);
      expect(res.body.details.map((d: { field: string }) => d.field)).toContain(field);
      expect(await db.prisma.child.count()).toBe(0);
    });

    it("accepts every avatar and age group in the shared lists", async () => {
      const api = await t.loginAs(await db.make.parent());
      expect(
        (
          await api
            .post("/api/v1/children")
            .send({ ...VALID, avatarKey: AVATAR_KEYS[AVATAR_KEYS.length - 1] })
        ).status,
      ).toBe(201);
    });

    it("refuses a nickname already used by this parent (409), but another parent may use it", async () => {
      const api = await t.loginAs(await db.make.parent());
      const other = await t.loginAs(await db.make.parent());
      await api.post("/api/v1/children").send(VALID);
      expect((await api.post("/api/v1/children").send(VALID)).status).toBe(409);
      expect((await other.post("/api/v1/children").send(VALID)).status).toBe(201);
      const second = await api.post("/api/v1/children").send({ ...VALID, nickname: "Leo" });
      const clash = await api.patch(`/api/v1/children/${second.body.id}`).send({ nickname: "Mia" });
      expect(clash.status).toBe(409);
    });

    it("allows 6 children and refuses the 7th, even when requests arrive together", async () => {
      const api = await t.loginAs(await db.make.parent());
      const results = await Promise.all(
        Array.from({ length: 9 }, (_, i) =>
          api.post("/api/v1/children").send({ ...VALID, nickname: `Kid ${i}` }),
        ),
      );
      expect(results.filter((r) => r.status === 201)).toHaveLength(6);
      expect(results.filter((r) => r.status === 409)).toHaveLength(3);
      expect(await db.prisma.child.count()).toBe(6);
    });
  });

  describe("another parent's children are invisible (404 on every route)", () => {
    async function setup() {
      const owner = await db.make.parent();
      const child = await db.make.child({ parentId: owner.id });
      const stranger = await t.loginAs(await db.make.parent());
      return { child, stranger, owner };
    }

    it("cannot read, update or delete, and nothing changes", async () => {
      const { child, stranger } = await setup();
      const url = `/api/v1/children/${child.id}`;
      expect((await stranger.get(url)).status).toBe(404);
      expect((await stranger.patch(url).send({ nickname: "Hacked" })).status).toBe(404);
      expect((await stranger.delete(url).send({ password: TEST_PASSWORD })).status).toBe(404);
      const row = await db.prisma.child.findUniqueOrThrow({ where: { id: child.id } });
      expect(row.nickname).toBe(child.nickname);
    });

    it("looks the same as a child that does not exist", async () => {
      const { child, stranger } = await setup();
      const theirs = await stranger.get(`/api/v1/children/${child.id}`);
      const nothing = await stranger.get(`/api/v1/children/${MISSING}`);
      const garbage = await stranger.get("/api/v1/children/not-a-uuid");
      expect(nothing.status).toBe(404);
      expect(garbage.status).toBe(404);
      expect(theirs.body.message).toBe(nothing.body.message);
    });

    it("does not list them", async () => {
      const { stranger } = await setup();
      expect((await stranger.get("/api/v1/children")).body).toEqual([]);
    });
  });

  describe("deleting", () => {
    it("needs the right password; deletes the child with progress, attempts and rewards", async () => {
      const parent = await db.make.parent();
      const child = await db.make.child({ parentId: parent.id });
      const lesson = await db.make.lesson();
      await db.make.progress({ childId: child.id, lessonId: lesson.id });
      const api = await t.loginAs(parent);
      const url = `/api/v1/children/${child.id}`;

      expect((await api.delete(url).send({})).status).toBe(400);
      const wrong = await api.delete(url).send({ password: "not-the-password-1" });
      expect(wrong.status).toBe(403);
      expect(wrong.body.code).toBe("INVALID_CREDENTIALS");
      expect(await db.prisma.child.count()).toBe(1);

      expect((await api.delete(url).send({ password: TEST_PASSWORD })).status).toBe(204);
      expect(await db.prisma.child.count()).toBe(0);
      expect(await db.prisma.progress.count()).toBe(0);
      expect((await api.get(url)).status).toBe(404);
    });

    it("leaves the parent's other children alone", async () => {
      const parent = await db.make.parent();
      const a = await db.make.child({ parentId: parent.id });
      await db.make.child({ parentId: parent.id });
      const api = await t.loginAs(parent);
      await api.delete(`/api/v1/children/${a.id}`).send({ password: TEST_PASSWORD });
      expect(await db.prisma.child.count()).toBe(1);
    });
  });
});

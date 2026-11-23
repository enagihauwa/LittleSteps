import { TEST_PASSWORD } from "../factories";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const MISSING = "00000000-0000-4000-8000-000000000000";
const ME = "/api/v1/me/export";
const CHILD = (id: string) => `/api/v1/children/${id}/export`;

describe("data export and verified deletion (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  /** A parent with two children who have played, plus a bystander parent who must never appear. */
  async function world() {
    const parent = await db.make.parent({ displayName: "Ada Parent" });
    const mia = await db.make.child({ parentId: parent.id, nickname: "Mia" });
    const leo = await db.make.child({ parentId: parent.id, nickname: "Leo" });
    const activity = await db.make.activity();
    const attempt = await db.make.attempt({
      childId: mia.id,
      activityId: activity.id,
      status: "COMPLETED",
      stars: 3,
      hintsUsed: 1,
      retries: 2,
      completedAt: new Date(),
      answers: [{ q: 1, ok: true }],
    });
    await db.make.progress({
      childId: mia.id,
      lessonId: activity.lessonId,
      status: "COMPLETED",
      bestStars: 3,
      completedAt: new Date(),
    });
    const reward = await db.make.reward({ code: "first-lesson", title: "First lesson!" });
    await db.make.childReward({ childId: mia.id, rewardId: reward.id, attemptId: attempt.id });
    await db.prisma.consentRecord.createMany({
      data: [
        { parentId: parent.id, type: "PRIVACY_NOTICE", version: "2026-11-16" },
        { parentId: parent.id, type: "TERMS", version: "2026-11-16" },
      ],
    });
    await db.prisma.passwordResetToken.create({
      data: {
        parentId: parent.id,
        tokenHash: "reset-token-hash-".padEnd(64, "r"),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    const stranger = await db.make.parent({ displayName: "Stranger Danger" });
    const strangerChild = await db.make.child({ parentId: stranger.id, nickname: "Zed" });
    await db.make.attempt({ childId: strangerChild.id, activityId: activity.id });
    const api = await t.loginAs(parent);
    return { parent, mia, leo, activity, attempt, stranger, strangerChild, api };
  }

  describe("access", () => {
    it("needs a login", async () => {
      const api = t.agent();
      expect((await api.post(ME).send({ password: TEST_PASSWORD })).status).toBe(401);
      expect((await api.post(CHILD(MISSING)).send({ password: TEST_PASSWORD })).status).toBe(401);
    });

    it("needs the right password: missing is 400, wrong is 403, and nothing is returned", async () => {
      const w = await world();
      expect((await w.api.post(ME).send({})).status).toBe(400);
      const wrong = await w.api.post(ME).send({ password: "not-the-password-1" });
      expect(wrong.status).toBe(403);
      expect(wrong.body.code).toBe("INVALID_CREDENTIALS");
      expect(JSON.stringify(wrong.body)).not.toContain(w.parent.email);
      const wrongChild = await w.api.post(CHILD(w.mia.id)).send({ password: "not-the-password-1" });
      expect(wrongChild.status).toBe(403);
      expect(JSON.stringify(wrongChild.body)).not.toContain("Mia");
    });

    it("another parent's child, a missing one and a malformed id are all the same 404", async () => {
      const w = await world();
      const bodies = [];
      for (const id of [w.strangerChild.id, MISSING, "not-a-uuid"]) {
        const res = await w.api.post(CHILD(id)).send({ password: TEST_PASSWORD });
        expect(res.status).toBe(404);
        bodies.push(res.body.message);
      }
      expect(new Set(bodies).size).toBe(1);
      // a wrong password for someone else's child is still a 404, never a hint about the child
      const res = await w.api.post(CHILD(w.strangerChild.id)).send({ password: "wrong-wrong-1" });
      expect(res.status).toBe(404);
    });

    it("is rate limited like the other password-protected actions, even with the right password", async () => {
      const limited = await createTestApp({ env: { RATE_LIMIT_SCALE: "1" } });
      try {
        const parent = await db.make.parent();
        const api = await limited.loginAs(parent);
        const statuses: number[] = [];
        for (let i = 0; i < 7; i += 1) {
          statuses.push((await api.post(ME).send({ password: TEST_PASSWORD })).status);
        }
        // 5 a minute, then refused with a wait time, though every password was right
        expect(statuses.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
        expect(statuses.slice(5)).toEqual([429, 429]);
      } finally {
        await limited.close();
      }
    });
  });

  describe("the full export", () => {
    it("contains the parent, consents and every child with their learning data", async () => {
      const w = await world();
      const res = await w.api.post(ME).send({ password: TEST_PASSWORD });
      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(res.headers["content-disposition"]).toMatch(/^attachment; filename=".+\.json"$/);
      expect(Object.keys(res.body).sort()).toEqual([
        "children",
        "consents",
        "exportedAt",
        "format",
        "parent",
      ]);
      expect(res.body.format).toBe("littlesteps-export-v1");
      expect(Number.isNaN(Date.parse(res.body.exportedAt))).toBe(false);

      expect(Object.keys(res.body.parent).sort()).toEqual([
        "breakReminderMinutes",
        "createdAt",
        "displayName",
        "email",
        "id",
      ]);
      expect(res.body.parent).toMatchObject({
        id: w.parent.id,
        email: w.parent.email,
        displayName: "Ada Parent",
      });
      expect(res.body.consents.map((c: { type: string }) => c.type).sort()).toEqual([
        "PRIVACY_NOTICE",
        "TERMS",
      ]);

      const kids = res.body.children as {
        id: string;
        nickname: string;
        lessonProgress: unknown[];
        attempts: Record<string, unknown>[];
        badges: { code: string; title: string }[];
      }[];
      expect(kids.map((k) => k.nickname)).toEqual(["Mia", "Leo"]);
      const mia = kids[0]!;
      expect(mia.lessonProgress).toHaveLength(1);
      expect(mia.lessonProgress[0]).toMatchObject({ status: "COMPLETED", bestStars: 3 });
      expect(mia.attempts).toHaveLength(1);
      expect(mia.attempts[0]).toMatchObject({
        attemptId: w.attempt.id,
        stars: 3,
        hintsUsed: 1,
        retries: 2,
        status: "COMPLETED",
        answers: [{ q: 1, ok: true }],
      });
      expect(mia.badges).toEqual([
        expect.objectContaining({ code: "first-lesson", title: "First lesson!" }),
      ]);
      expect(kids[1]).toMatchObject({
        nickname: "Leo",
        attempts: [],
        badges: [],
        lessonProgress: [],
      });
    });

    it("never contains a secret: no password hash, session or reset token, or any internal key name", async () => {
      const w = await world();
      const row = await db.prisma.parent.findUniqueOrThrow({ where: { id: w.parent.id } });
      const sessions = await db.prisma.refreshSession.findMany({
        where: { parentId: w.parent.id },
      });
      const resets = await db.prisma.passwordResetToken.findMany({
        where: { parentId: w.parent.id },
      });
      expect(sessions.length).toBeGreaterThan(0);
      expect(resets.length).toBeGreaterThan(0);

      const text = JSON.stringify((await w.api.post(ME).send({ password: TEST_PASSWORD })).body);
      expect(text).not.toContain(row.passwordHash);
      for (const s of sessions) expect(text).not.toContain(s.tokenHash);
      for (const r of resets) expect(text).not.toContain(r.tokenHash);
      for (const word of ["passwordHash", "tokenHash", "familyId", "refresh", "parentId"]) {
        expect(text).not.toContain(word);
      }
    });

    it("holds only this parent's data: nothing of another family, even one sharing content", async () => {
      const w = await world();
      const text = JSON.stringify((await w.api.post(ME).send({ password: TEST_PASSWORD })).body);
      for (const other of [
        w.stranger.email,
        w.stranger.id,
        w.strangerChild.id,
        "Stranger Danger",
        "Zed",
      ]) {
        expect(text).not.toContain(other);
      }
      // the stranger's own attempt is not in anybody else's export
      const attemptIds = (
        await w.api.post(ME).send({ password: TEST_PASSWORD })
      ).body.children.flatMap((c: { attempts: { attemptId: string }[] }) =>
        c.attempts.map((a) => a.attemptId),
      );
      expect(attemptIds).toEqual([w.attempt.id]);
    });

    it("a parent with no children still exports their profile", async () => {
      const parent = await db.make.parent();
      const api = await t.loginAs(parent);
      const res = await api.post(ME).send({ password: TEST_PASSWORD });
      expect(res.status).toBe(200);
      expect(res.body.children).toEqual([]);
      expect(res.body.parent.email).toBe(parent.email);
    });
  });

  describe("one child's export", () => {
    it("holds only that child and the same detail", async () => {
      const w = await world();
      const res = await w.api.post(CHILD(w.mia.id)).send({ password: TEST_PASSWORD });
      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(Object.keys(res.body).sort()).toEqual(["child", "exportedAt", "format"]);
      expect(res.body.child).toMatchObject({ id: w.mia.id, nickname: "Mia" });
      expect(res.body.child.attempts).toHaveLength(1);
      expect(res.body.child.badges).toHaveLength(1);
      const text = JSON.stringify(res.body);
      for (const other of ["Leo", w.leo.id, w.parent.email, "Zed", w.stranger.email]) {
        expect(text).not.toContain(other);
      }
    });
  });

  /**
   * Every export field is decided on purpose. When a column is added to one of these tables this
   * test fails until it is either exported (in `export.service.ts`) or listed as not exported
   * here, with the reason.
   */
  describe("the export covers every stored column or says why not", () => {
    const EXPORTED_OR_EXCLUDED: Record<string, { exported: string[]; excluded: string[] }> = {
      Parent: {
        exported: ["id", "email", "displayName", "breakReminderMinutes", "createdAt"],
        excluded: ["passwordHash", "updatedAt"], // secret; bookkeeping
      },
      ConsentRecord: {
        exported: ["type", "version", "acceptedAt"],
        excluded: ["id", "parentId"], // internal keys
      },
      Child: {
        exported: ["id", "nickname", "ageGroup", "avatarKey", "createdAt"],
        excluded: ["parentId", "updatedAt"],
      },
      Progress: {
        exported: ["status", "bestStars", "completedAt", "lastPlayedAt"], // plus the lesson, by name
        excluded: ["id", "childId", "lessonId", "createdAt", "updatedAt"],
      },
      ActivityAttempt: {
        exported: [
          "id",
          "status",
          "stars",
          "correctCount",
          "totalQuestions",
          "hintsUsed",
          "retries",
          "answers",
          "startedAt",
          "completedAt",
        ],
        excluded: ["childId", "activityId", "lessonId"], // exported as the activity and lesson names
      },
      ChildReward: {
        exported: ["awardedAt"], // plus the reward's code and title
        excluded: ["id", "childId", "rewardId", "attemptId"],
      },
      RefreshSession: {
        exported: [],
        excluded: [
          "id",
          "parentId",
          "familyId",
          "tokenHash",
          "expiresAt",
          "revokedAt",
          "createdAt",
        ], // login machinery, secrets
      },
      PasswordResetToken: {
        exported: [],
        excluded: ["id", "parentId", "tokenHash", "expiresAt", "usedAt", "createdAt"],
      },
    };

    it("accounts for every column of every table that holds a parent's or child's data", async () => {
      for (const [table, { exported, excluded }] of Object.entries(EXPORTED_OR_EXCLUDED)) {
        const columns = (
          await db.prisma.$queryRawUnsafe<{ column_name: string }[]>(
            `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '${table}'`,
          )
        ).map((c) => c.column_name);
        expect([table, [...columns].sort()]).toEqual([table, [...exported, ...excluded].sort()]);
      }
    });
  });

  /**
   * Deletion is checked table by table, and the list of tables is read from the database, so a
   * future table with a `parentId` or `childId` column (for example the adaptive learning data)
   * fails here until it is covered, instead of silently surviving a deletion.
   */
  describe("deletion leaves nothing behind", () => {
    const columnTables = async (column: string) =>
      (
        await db.prisma.$queryRawUnsafe<{ table_name: string }[]>(
          `SELECT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = '${column}' ORDER BY table_name`,
        )
      ).map((r) => r.table_name);

    const countWhere = async (table: string, column: string, ids: string[]) =>
      Number(
        (
          await db.prisma.$queryRawUnsafe<{ n: bigint }[]>(
            `SELECT count(*)::bigint AS n FROM "${table}" WHERE "${column}" = ANY($1::uuid[])`,
            ids,
          )
        )[0]!.n,
      );

    it("knows every table that holds a parent's or a child's data", async () => {
      expect(await columnTables("parentId")).toEqual([
        "Child",
        "ConsentRecord",
        "PasswordResetToken",
        "RefreshSession",
      ]);
      expect(await columnTables("childId")).toEqual(["ActivityAttempt", "ChildReward", "Progress"]);
    });

    it("deleting a child erases their rows in every child table and no one else's", async () => {
      const w = await world();
      // give the second child rows too, so we can see they are untouched
      await db.make.attempt({ childId: w.leo.id, activityId: w.activity.id });
      for (const table of await columnTables("childId")) {
        expect(await countWhere(table, "childId", [w.mia.id])).toBeGreaterThan(0);
      }

      const res = await w.api
        .delete(`/api/v1/children/${w.mia.id}`)
        .send({ password: TEST_PASSWORD });
      expect(res.status).toBe(204);
      for (const table of await columnTables("childId")) {
        expect([table, await countWhere(table, "childId", [w.mia.id])]).toEqual([table, 0]);
      }
      expect(await countWhere("Child", "id", [w.mia.id])).toBe(0);
      // the sibling and the other family are untouched
      expect(await countWhere("ActivityAttempt", "childId", [w.leo.id])).toBe(1);
      expect(await countWhere("ActivityAttempt", "childId", [w.strangerChild.id])).toBe(1);
      // and the export no longer holds the child
      const after = await w.api.post(ME).send({ password: TEST_PASSWORD });
      expect(after.body.children.map((k: { nickname: string }) => k.nickname)).toEqual(["Leo"]);
    });

    it("deleting the account erases every parent and child row in every table", async () => {
      const w = await world();
      const kids = [w.mia.id, w.leo.id];
      await db.make.attempt({ childId: w.leo.id, activityId: w.activity.id });
      for (const table of await columnTables("parentId")) {
        expect(await countWhere(table, "parentId", [w.parent.id])).toBeGreaterThan(0);
      }

      const res = await w.api.delete("/api/v1/me").send({ password: TEST_PASSWORD });
      expect(res.status).toBe(204);

      for (const table of await columnTables("parentId")) {
        expect([table, await countWhere(table, "parentId", [w.parent.id])]).toEqual([table, 0]);
      }
      for (const table of await columnTables("childId")) {
        expect([table, await countWhere(table, "childId", kids)]).toEqual([table, 0]);
      }
      expect(await countWhere("Parent", "id", [w.parent.id])).toBe(0);
      // the other family keeps everything
      expect(await countWhere("Parent", "id", [w.stranger.id])).toBe(1);
      expect(await countWhere("Child", "id", [w.strangerChild.id])).toBe(1);
      expect(await countWhere("ActivityAttempt", "childId", [w.strangerChild.id])).toBe(1);
    });
  });
});

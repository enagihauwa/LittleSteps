import { seedMinimalContent } from "../fixtures/minimal-content";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { acquireCloneLock, resetDatabase, withAdminClient } from "../helpers/test-database";
import { useTestDatabase } from "../helpers/use-test-database";

/**
 * Tests of the test harness itself: if these break, every integration test is suspect.
 */
describe("integration test harness", () => {
  const db = useTestDatabase();

  describe("database reset between tests", () => {
    it("test 1 writes data", async () => {
      await db.make.child();
      expect(await db.prisma.parent.count()).toBe(1);
      expect(await db.prisma.child.count()).toBe(1);
    });

    it("test 2 starts from an empty database (test 1's data is gone)", async () => {
      expect(await db.prisma.parent.count()).toBe(0);
      expect(await db.prisma.child.count()).toBe(0);
    });

    it("empties content and learner tables too, but keeps the schema and migration history", async () => {
      const content = await seedMinimalContent(db.prisma);
      const child = await db.make.child();
      await db.make.attempt({ childId: child.id, activityId: content.quiz.id });
      expect(await db.prisma.activityAttempt.count()).toBe(1);

      // Simulate the start of the next test.
      await resetDatabase(db.prisma);

      expect(await db.prisma.category.count()).toBe(0);
      expect(await db.prisma.activityAttempt.count()).toBe(0);
      const rows = await db.prisma.$queryRaw<{ count: bigint }[]>`
        SELECT count(*) FROM _prisma_migrations`;
      expect(Number(rows[0]?.count)).toBeGreaterThanOrEqual(2);
    });
  });

  describe("factories", () => {
    it("generates unique, valid parents without configuration", async () => {
      const [a, b] = [await db.make.parent(), await db.make.parent()];
      expect(a.email).not.toBe(b.email);
      expect(a.email).toBe(a.email.toLowerCase());
    });

    it("creates the parent a child needs, or uses the one provided", async () => {
      const auto = await db.make.child();
      expect(await db.prisma.parent.count({ where: { id: auto.parentId } })).toBe(1);

      const parent = await db.make.parent();
      const a = await db.make.child({ parentId: parent.id });
      const b = await db.make.child({ parentId: parent.id });
      expect([a.parentId, b.parentId]).toEqual([parent.id, parent.id]);
      expect(a.nickname).not.toBe(b.nickname);
    });

    it("accepts overrides", async () => {
      const child = await db.make.child({ nickname: "Zed", ageGroup: "AGE_5", avatarKey: "owl" });
      expect(child).toMatchObject({ nickname: "Zed", ageGroup: "AGE_5", avatarKey: "owl" });
    });

    it("builds a consistent content tree and marks the first option correct by default", async () => {
      const question = await db.make.question({
        options: [{ label: "Apple" }, { label: "Ball" }, { label: "Cat" }],
      });
      expect(question.options.map((o) => o.label)).toEqual(["Apple", "Ball", "Cat"]);
      expect(question.options.map((o) => o.isCorrect)).toEqual([true, false, false]);

      const activity = await db.prisma.activity.findUniqueOrThrow({
        where: { id: question.activityId },
        include: { lesson: { include: { category: true } } },
      });
      expect(activity.lesson.category.id).toBe(activity.lesson.categoryId);
    });

    it("derives an attempt's lesson from its activity so the rows are always consistent", async () => {
      const child = await db.make.child();
      const activity = await db.make.activity();
      const attempt = await db.make.attempt({ childId: child.id, activityId: activity.id });
      expect(attempt.lessonId).toBe(activity.lessonId);
    });

    it("creates progress, rewards and awards", async () => {
      const child = await db.make.child();
      const reward = await db.make.reward({ code: "first-lesson" });
      await db.make.childReward({ childId: child.id, rewardId: reward.id });
      await db.make.progress({ childId: child.id });
      expect(await db.prisma.childReward.count({ where: { childId: child.id } })).toBe(1);
      expect(await db.prisma.progress.count({ where: { childId: child.id } })).toBe(1);
    });
  });

  describe("minimal content fixture", () => {
    it("creates a realistic alphabet lesson with activities, options and a reward", async () => {
      const content = await seedMinimalContent(db.prisma);

      expect(content.category.slug).toBe("alphabet");
      expect(content.flashcards.questions.map((q) => q.prompt)).toEqual([
        "A is for Apple",
        "B is for Ball",
        "C is for Cat",
      ]);
      const [question] = content.quiz.questions;
      expect(question?.options.filter((o) => o.isCorrect).map((o) => o.label)).toEqual(["Apple"]);
      expect(content.firstLessonReward.code).toBe("first-lesson");
    });

    it("can be loaded in every test because the database is reset in between", async () => {
      await expect(seedMinimalContent(db.prisma)).resolves.toBeDefined();
    });
  });

  describe("worker database creation lock", () => {
    const original = process.env["TEST_DB_CLONE_LOCK_TIMEOUT_MS"];
    afterEach(() => {
      if (original === undefined) delete process.env["TEST_DB_CLONE_LOCK_TIMEOUT_MS"];
      else process.env["TEST_DB_CLONE_LOCK_TIMEOUT_MS"] = original;
    });

    it("fails fast with a clear message instead of hanging when another run holds the lock", async () => {
      process.env["TEST_DB_CLONE_LOCK_TIMEOUT_MS"] = "400";
      await withAdminClient(async (holder) => {
        await acquireCloneLock(holder); // another run is "stuck" holding the lock
        const started = Date.now();
        await expect(withAdminClient((waiter) => acquireCloneLock(waiter))).rejects.toThrow(
          /Timed out waiting to clone the test database/,
        );
        expect(Date.now() - started).toBeLessThan(5000);
      });
    });

    it("succeeds again once the lock is released", async () => {
      process.env["TEST_DB_CLONE_LOCK_TIMEOUT_MS"] = "2000";
      await withAdminClient((client) => acquireCloneLock(client)); // lock dies with the connection
      await expect(withAdminClient((client) => acquireCloneLock(client))).resolves.toBeUndefined();
    });
  });

  describe("test application", () => {
    let testApp: TestApp | undefined;
    afterEach(async () => {
      await testApp?.close();
      testApp = undefined;
    });

    it("boots the real app on the same database the test writes to", async () => {
      const parent = await db.make.parent({ displayName: "Visible to the app" });
      testApp = await createTestApp();

      const fromApp = await testApp.prisma.parent.findUniqueOrThrow({ where: { id: parent.id } });
      expect(fromApp.displayName).toBe("Visible to the app");
      await testApp.request().get("/api/v1/health/ready").expect(200);
    });

    it("provides an agent that sends the required client header", async () => {
      testApp = await createTestApp();
      const agent = testApp.agent();
      const res = await agent.get("/api/v1/health").expect(200);
      expect(res.body).toEqual({ status: "ok" });
    });

    it("restores process.env when closed", async () => {
      const before = process.env["DATABASE_URL"];
      testApp = await createTestApp({ env: { LOG_LEVEL: "error" } });
      expect(process.env["LOG_LEVEL"]).toBe("error");
      await testApp.close();
      testApp = undefined;
      expect(process.env["LOG_LEVEL"]).not.toBe("error");
      expect(process.env["DATABASE_URL"]).toBe(before);
    });
  });
});

import { lessonLockKey } from "../../src/progress/progress.service";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const MISSING = "00000000-0000-4000-8000-000000000000";
const base = (childId: string) => `/api/v1/children/${childId}/attempts`;

describe("lesson progress from finished attempts (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  /** A parent and child with a published lesson of three 3-question quizzes. */
  async function world(ageGroup: "AGE_2" | "AGE_3" | "AGE_4" | "AGE_5" = "AGE_3") {
    const parent = await db.make.parent();
    const child = await db.make.child({ parentId: parent.id, ageGroup });
    const api = await t.loginAs(parent);
    const category = await db.make.category({ slug: "alphabet", sortOrder: 1 });
    const lesson = await db.make.lesson({ categoryId: category.id, sortOrder: 1 });
    const activities = [];
    for (let i = 1; i <= 3; i++) {
      const activity = await db.make.activity({ lessonId: lesson.id, sortOrder: i });
      for (let q = 1; q <= 3; q++)
        await db.make.question({ activityId: activity.id, sortOrder: q });
      activities.push(activity);
    }
    return { parent, child, api, category, lesson, activities };
  }
  type World = Awaited<ReturnType<typeof world>>;

  /** Play one activity: start, then finish with the given hints and wrong tries. */
  async function play(w: World, activityId: string, hintsUsed = 0, retries = 0) {
    const a = await w.api.post(base(w.child.id)).send({ activityId });
    expect(a.status).toBe(201);
    const done = await w.api
      .post(`${base(w.child.id)}/${a.body.id}/complete`)
      .send({ hintsUsed, retries });
    expect(done.status).toBe(200);
    return done.body as { stars: number; lessonProgress: { status: string; bestStars: number } };
  }
  const row = (w: World) =>
    db.prisma.progress.findUnique({
      where: { childId_lessonId: { childId: w.child.id, lessonId: w.lesson.id } },
    });

  it("needs a login", async () => {
    expect((await t.agent().get(`/api/v1/children/${MISSING}/progress`)).status).toBe(401);
  });

  it("has no progress rows until a first attempt is finished (starting alone changes nothing)", async () => {
    const w = await world();
    await w.api.post(base(w.child.id)).send({ activityId: w.activities[0]!.id });
    expect(await row(w)).toBeNull();
  });

  it("one finished activity makes the lesson IN_PROGRESS, with the average of the best stars", async () => {
    const w = await world();
    const done = await play(w, w.activities[0]!.id); // 3 stars
    expect(done.lessonProgress).toMatchObject({
      lessonId: w.lesson.id,
      status: "IN_PROGRESS",
      bestStars: 1, // (3 + 0 + 0) / 3
    });
    const saved = await row(w);
    expect(saved).toMatchObject({ status: "IN_PROGRESS", bestStars: 1, completedAt: null });
    expect(saved?.lastPlayedAt).not.toBeNull();
  });

  it("finishing every published activity completes the lesson, once, with the rounded average", async () => {
    const w = await world();
    await play(w, w.activities[0]!.id); // 3
    await play(w, w.activities[1]!.id, 1, 0); // 2
    const last = await play(w, w.activities[2]!.id, 0, 4); // 1
    expect(last.lessonProgress).toMatchObject({ status: "COMPLETED", bestStars: 2 }); // (3+2+1)/3
    const saved = await row(w);
    expect(saved).toMatchObject({ status: "COMPLETED", bestStars: 2 });
    expect(saved?.completedAt).not.toBeNull();
  });

  it("a replay can only improve: better stars raise it, worse stars never lower it, completedAt stays", async () => {
    const w = await world();
    for (const a of w.activities) await play(w, a.id, 1, 0); // 2 stars each
    const first = await row(w);
    expect(first).toMatchObject({ status: "COMPLETED", bestStars: 2 });

    const worse = await play(w, w.activities[0]!.id, 5, 50); // 1 star: best stays 2
    expect(worse.stars).toBe(1);
    expect(worse.lessonProgress.bestStars).toBe(2);

    for (const a of w.activities) await play(w, a.id, 0, 0); // 3 stars each
    const better = await row(w);
    expect(better).toMatchObject({ status: "COMPLETED", bestStars: 3 });
    expect(better?.completedAt?.getTime()).toBe(first?.completedAt?.getTime());
    expect(await db.prisma.progress.count()).toBe(1);
  });

  it("only published activities count, and a lesson that gains an activity stays COMPLETED", async () => {
    const w = await world();
    await db.prisma.activity.update({
      where: { id: w.activities[2]!.id },
      data: { isPublished: false },
    });
    await play(w, w.activities[0]!.id);
    const done = await play(w, w.activities[1]!.id);
    expect(done.lessonProgress.status).toBe("COMPLETED");

    await db.make.activity({ lessonId: w.lesson.id, sortOrder: 9 }); // a new published activity
    await play(w, w.activities[0]!.id);
    expect((await row(w))?.status).toBe("COMPLETED");
  });

  it("two activities finished at the same moment still complete the lesson, with one row", async () => {
    const w = await world();
    await play(w, w.activities[0]!.id);
    const startA = await w.api.post(base(w.child.id)).send({ activityId: w.activities[1]!.id });
    const startB = await w.api.post(base(w.child.id)).send({ activityId: w.activities[2]!.id });
    const finish = (id: string) =>
      w.api.post(`${base(w.child.id)}/${id}/complete`).send({ hintsUsed: 0, retries: 0 });
    const [x, y] = await Promise.all([finish(startA.body.id), finish(startB.body.id)]);
    expect([x.status, y.status]).toEqual([200, 200]);
    expect(await row(w)).toMatchObject({ status: "COMPLETED", bestStars: 3 });
    expect(await db.prisma.progress.count()).toBe(1);
  });

  it("finishing an activity waits for the lesson's lock, so lesson updates cannot overlap", async () => {
    const w = await world();
    const a = await w.api.post(base(w.child.id)).send({ activityId: w.activities[0]!.id });
    let finished = false;
    let request: Promise<unknown> = Promise.resolve();
    await db.prisma.$transaction(async (tx) => {
      // Hold the same lock the server takes for this child and lesson.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lessonLockKey(w.child.id, w.lesson.id)}, 0))`;
      request = w.api
        .post(`${base(w.child.id)}/${a.body.id}/complete`)
        .send({ hintsUsed: 0, retries: 0 })
        .then((res) => {
          finished = true;
          return res;
        });
      await new Promise((resolve) => setTimeout(resolve, 700));
      expect(finished).toBe(false); // still waiting for the lock
      expect(
        (await db.prisma.activityAttempt.findUniqueOrThrow({ where: { id: a.body.id } })).status,
      ).toBe("IN_PROGRESS");
    });
    const res = (await request) as { status: number };
    expect(res.status).toBe(200);
    expect(finished).toBe(true);
    expect(await row(w)).toMatchObject({ status: "IN_PROGRESS", bestStars: 1 });
  });

  it("completing the same attempt twice does not change progress", async () => {
    const w = await world();
    const a = await w.api.post(base(w.child.id)).send({ activityId: w.activities[0]!.id });
    const send = () =>
      w.api.post(`${base(w.child.id)}/${a.body.id}/complete`).send({ hintsUsed: 0, retries: 0 });
    const first = await send();
    const second = await send();
    expect(second.body).toEqual(first.body);
    expect(await db.prisma.progress.count()).toBe(1);
  });

  it("progress is per child: a sibling who has played nothing stays NOT_STARTED", async () => {
    const w = await world();
    const sibling = await db.make.child({
      parentId: w.parent.id,
      nickname: "Sib",
      ageGroup: "AGE_3",
    });
    await play(w, w.activities[0]!.id);
    const res = await w.api.get(`/api/v1/children/${sibling.id}/progress`);
    expect(res.body[0].lessons[0]).toMatchObject({ status: "NOT_STARTED", bestStars: 0 });
  });

  describe("GET /children/:childId/progress", () => {
    it("lists every published category and lesson suited to the child, with status, stars and counts", async () => {
      const w = await world("AGE_3");
      await db.make.lesson({ categoryId: w.category.id, sortOrder: 2, minAgeGroup: "AGE_5" }); // too hard
      await db.make.lesson({ categoryId: w.category.id, sortOrder: 3, isPublished: false });
      const numbers = await db.make.category({ slug: "numbers", sortOrder: 2 });
      await db.make.category({ slug: "hidden", sortOrder: 3, isPublished: false });
      const second = await db.make.lesson({ categoryId: numbers.id, sortOrder: 1 });
      const activity = await db.make.activity({ lessonId: second.id });
      await db.make.question({ activityId: activity.id });
      for (const a of w.activities) await play(w, a.id); // completes the alphabet lesson with 3 stars

      const res = await w.api.get(`/api/v1/children/${w.child.id}/progress`);
      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("private, no-cache");
      expect(res.body.map((c: { slug: string }) => c.slug)).toEqual(["alphabet", "numbers"]);
      expect(res.body[0]).toMatchObject({
        slug: "alphabet",
        lessonCount: 1,
        completedCount: 1,
        stars: 3,
      });
      expect(res.body[0].lessons).toHaveLength(1);
      expect(res.body[0].lessons[0]).toMatchObject({
        id: w.lesson.id,
        status: "COMPLETED",
        bestStars: 3,
      });
      expect(res.body[0].lessons[0].completedAt).toEqual(expect.any(String));
      expect(res.body[1]).toMatchObject({
        slug: "numbers",
        lessonCount: 1,
        completedCount: 0,
        stars: 0,
      });
      expect(res.body[1].lessons[0]).toMatchObject({ status: "NOT_STARTED", completedAt: null });
    });

    it("the content API's lesson list and category counts show the same progress", async () => {
      const w = await world();
      for (const a of w.activities) await play(w, a.id, 1, 0);
      const lessons = await w.api.get(`/api/v1/children/${w.child.id}/categories/alphabet/lessons`);
      expect(lessons.body[0]).toMatchObject({ status: "COMPLETED", bestStars: 2 });
      const categories = await w.api.get(`/api/v1/children/${w.child.id}/categories`);
      expect(categories.body[0]).toMatchObject({ completedCount: 1 });
    });

    it("another parent's child, and a malformed id, are a 404", async () => {
      const w = await world();
      const other = await t.loginAs(await db.make.parent());
      expect((await other.get(`/api/v1/children/${w.child.id}/progress`)).status).toBe(404);
      expect((await w.api.get("/api/v1/children/not-a-uuid/progress")).status).toBe(404);
    });
  });
});

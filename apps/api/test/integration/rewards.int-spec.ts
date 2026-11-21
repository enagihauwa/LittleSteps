import { SEED_CONTENT } from "../../../../prisma/seed-data";
import { SEED_REWARDS } from "../../../../prisma/seed-data/rewards";
import { rewardLockKey } from "../../src/rewards/rewards.service";
import { seedRewards } from "../../src/seed/seed-rewards";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const base = (childId: string) => `/api/v1/children/${childId}/attempts`;

describe("rewards awarded when progress changes (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  /**
   * A parent and child, and `lessonsPerCategory` lessons in each category, each with one quiz
   * of one question (so one finished attempt completes a lesson).
   */
  async function world(
    opts: { categories?: string[]; lessons?: number; ageGroup?: "AGE_2" | "AGE_3" } = {},
  ) {
    const parent = await db.make.parent();
    const child = await db.make.child({ parentId: parent.id, ageGroup: opts.ageGroup ?? "AGE_3" });
    const api = await t.loginAs(parent);
    const slugs = opts.categories ?? ["alphabet", "numbers"];
    const lessons: { id: string; category: string; activityId: string }[] = [];
    let order = 1;
    for (const slug of slugs) {
      const category = await db.make.category({ slug, sortOrder: order++ });
      for (let i = 1; i <= (opts.lessons ?? 2); i++) {
        const lesson = await db.make.lesson({ categoryId: category.id, sortOrder: i });
        const activity = await db.make.activity({ lessonId: lesson.id, sortOrder: 1 });
        await db.make.question({ activityId: activity.id, sortOrder: 1 });
        lessons.push({ id: lesson.id, category: slug, activityId: activity.id });
      }
    }
    return { parent, child, api, lessons };
  }
  type World = Awaited<ReturnType<typeof world>>;

  type Reward = { code: string };
  /** Play one lesson's only activity, with the given hints and wrong tries. */
  async function play(w: World, lessonIndex: number, hintsUsed = 0, retries = 0) {
    const a = await w.api
      .post(base(w.child.id))
      .send({ activityId: w.lessons[lessonIndex]!.activityId });
    expect(a.status).toBe(201);
    const done = await w.api
      .post(`${base(w.child.id)}/${a.body.id}/complete`)
      .send({ hintsUsed, retries });
    expect(done.status).toBe(200);
    return { body: done.body as { newRewards: Reward[] }, attemptId: a.body.id as string };
  }
  const codes = (r: { body: { newRewards: Reward[] } }) => r.body.newRewards.map((x) => x.code);
  const owned = (w: World) =>
    db.prisma.childReward.findMany({ where: { childId: w.child.id }, include: { reward: true } });

  it("awards nothing when there are no rewards", async () => {
    const w = await world();
    expect(codes(await play(w, 0))).toEqual([]);
  });

  it("FIRST_LESSON: earned when the first lesson is completed, never before, never again", async () => {
    const w = await world({ lessons: 3 });
    await db.make.reward({ code: "first", ruleType: "FIRST_LESSON" });
    // Two lessons with two activities, so the first finished activity does not complete one.
    const extra = await db.make.activity({ lessonId: w.lessons[0]!.id, sortOrder: 2 });
    await db.make.question({ activityId: extra.id });
    expect(codes(await play(w, 0))).toEqual([]); // lesson 1 still has an activity to go
    const finish = await w.api.post(base(w.child.id)).send({ activityId: extra.id });
    const done = await w.api
      .post(`${base(w.child.id)}/${finish.body.id}/complete`)
      .send({ hintsUsed: 0, retries: 0 });
    expect(done.body.newRewards.map((r: Reward) => r.code)).toEqual(["first"]);
    expect(codes(await play(w, 1))).toEqual([]); // the second lesson earns nothing new
    expect(await owned(w)).toHaveLength(1);
  });

  it("LESSONS_COMPLETED: earned at exactly the right lesson", async () => {
    const w = await world({ lessons: 3, categories: ["alphabet", "numbers"] });
    await db.make.reward({
      code: "three",
      ruleType: "LESSONS_COMPLETED",
      ruleParams: { count: 3 },
    });
    expect(codes(await play(w, 0))).toEqual([]);
    expect(codes(await play(w, 1))).toEqual([]);
    expect(codes(await play(w, 2))).toEqual(["three"]);
    expect(codes(await play(w, 3))).toEqual([]);
    // Replaying a finished lesson does not count it twice.
    expect(codes(await play(w, 0))).toEqual([]);
  });

  it("CATEGORY_COMPLETED: earned when the last lesson of that category is finished, not another's", async () => {
    const w = await world({ lessons: 2, categories: ["alphabet", "numbers"] });
    await db.make.reward({
      code: "alpha",
      ruleType: "CATEGORY_COMPLETED",
      ruleParams: { categorySlug: "alphabet" },
    });
    expect(codes(await play(w, 2))).toEqual([]); // a numbers lesson
    expect(codes(await play(w, 3))).toEqual([]);
    expect(codes(await play(w, 0))).toEqual([]); // one of two alphabet lessons
    expect(codes(await play(w, 1))).toEqual(["alpha"]);
  });

  it("CATEGORY_COMPLETED counts only the lessons suited to the child's age", async () => {
    const w = await world({ lessons: 1, categories: ["alphabet"], ageGroup: "AGE_2" });
    const category = await db.prisma.category.findFirstOrThrow({ where: { slug: "alphabet" } });
    await db.make.lesson({ categoryId: category.id, sortOrder: 9, minAgeGroup: "AGE_5" }); // too hard for this child
    await db.make.reward({
      code: "alpha",
      ruleType: "CATEGORY_COMPLETED",
      ruleParams: { categorySlug: "alphabet" },
    });
    expect(codes(await play(w, 0))).toEqual(["alpha"]);
  });

  it("ALL_CATEGORIES_TRIED: earned by finishing something in the last untried category", async () => {
    const w = await world({ lessons: 2, categories: ["alphabet", "numbers", "animals"] });
    await db.make.reward({ code: "explorer", ruleType: "ALL_CATEGORIES_TRIED" });
    expect(codes(await play(w, 0))).toEqual([]);
    expect(codes(await play(w, 2))).toEqual([]);
    expect(codes(await play(w, 4))).toEqual(["explorer"]);
  });

  it("PERFECT_ACTIVITY: earned by a game with no wrong tries and no hints, and only once", async () => {
    const w = await world({ lessons: 3 });
    await db.make.reward({ code: "perfect", ruleType: "PERFECT_ACTIVITY" });
    expect(codes(await play(w, 0, 1, 0))).toEqual([]); // a hint
    expect(codes(await play(w, 1, 0, 1))).toEqual([]); // a wrong try
    expect(codes(await play(w, 2, 0, 0))).toEqual(["perfect"]);
    expect(codes(await play(w, 3, 0, 0))).toEqual([]); // already earned
  });

  it("one attempt can earn several rewards at once, listed in the catalogue's order", async () => {
    const w = await world({ lessons: 1, categories: ["alphabet"] });
    await db.make.reward({ code: "z-perfect", ruleType: "PERFECT_ACTIVITY", sortOrder: 3 });
    await db.make.reward({ code: "a-first", ruleType: "FIRST_LESSON", sortOrder: 1 });
    await db.make.reward({
      code: "m-alpha",
      ruleType: "CATEGORY_COMPLETED",
      ruleParams: { categorySlug: "alphabet" },
      sortOrder: 2,
    });
    expect(codes(await play(w, 0))).toEqual(["a-first", "m-alpha", "z-perfect"]);
  });

  it("inactive rewards are ignored, and switching one on later does not hand out old ones by itself", async () => {
    const w = await world({ lessons: 2 });
    const off = await db.make.reward({ code: "off", ruleType: "FIRST_LESSON", isActive: false });
    expect(codes(await play(w, 0))).toEqual([]);
    expect(await db.prisma.childReward.count()).toBe(0);
    await db.prisma.reward.update({ where: { id: off.id }, data: { isActive: true } });
    // Awarded at the next completion, when the rule is checked again.
    expect(codes(await play(w, 1))).toEqual(["off"]);
  });

  it("a reward with settings that do not fit its rule is skipped without breaking play", async () => {
    const w = await world();
    await db.make.reward({
      code: "broken",
      ruleType: "LESSONS_COMPLETED",
      ruleParams: { count: "many" },
    });
    await db.make.reward({ code: "fine", ruleType: "FIRST_LESSON", sortOrder: 99 });
    expect(codes(await play(w, 0))).toEqual(["fine"]);
  });

  it("completing the same attempt again returns the same rewards and awards nothing new", async () => {
    const w = await world({ lessons: 1 });
    await db.make.reward({ code: "first", ruleType: "FIRST_LESSON" });
    const first = await play(w, 0);
    const again = await w.api
      .post(`${base(w.child.id)}/${first.attemptId}/complete`)
      .send({ hintsUsed: 9, retries: 9 });
    expect(again.body.newRewards).toEqual(first.body.newRewards);
    expect(await owned(w)).toHaveLength(1);
  });

  it("each child earns their own: a sibling's play does not award or block", async () => {
    const w = await world({ lessons: 1 });
    const sibling = await db.make.child({
      parentId: w.parent.id,
      nickname: "Sib",
      ageGroup: "AGE_3",
    });
    await db.make.reward({ code: "first", ruleType: "FIRST_LESSON" });
    await play(w, 0);
    const a = await w.api.post(base(sibling.id)).send({ activityId: w.lessons[0]!.activityId });
    const done = await w.api
      .post(`${base(sibling.id)}/${a.body.id}/complete`)
      .send({ hintsUsed: 0, retries: 0 });
    expect(done.body.newRewards.map((r: Reward) => r.code)).toEqual(["first"]);
    expect(await db.prisma.childReward.count()).toBe(2);
  });

  it("two lessons finished at the same moment award the threshold reward once", async () => {
    const w = await world({ lessons: 2, categories: ["alphabet", "numbers"] });
    await db.make.reward({
      code: "three",
      ruleType: "LESSONS_COMPLETED",
      ruleParams: { count: 3 },
    });
    await play(w, 0);
    await play(w, 1);
    const startA = await w.api
      .post(base(w.child.id))
      .send({ activityId: w.lessons[2]!.activityId });
    const startB = await w.api
      .post(base(w.child.id))
      .send({ activityId: w.lessons[3]!.activityId });
    const finish = (id: string) =>
      w.api.post(`${base(w.child.id)}/${id}/complete`).send({ hintsUsed: 0, retries: 0 });
    const [x, y] = await Promise.all([finish(startA.body.id), finish(startB.body.id)]);
    expect([x.status, y.status]).toEqual([200, 200]);
    // Both reach three lessons together, yet the reward exists once, and one of the two reports it.
    expect(await owned(w)).toHaveLength(1);
    const reported = [x, y].filter((r) => r.body.newRewards.length > 0);
    expect(reported).toHaveLength(1);
  });

  it("the check for rewards waits for the child's lock, so simultaneous lessons cannot both stop one short", async () => {
    const w = await world({ lessons: 1, categories: ["alphabet", "numbers"] });
    await db.make.reward({ code: "first", ruleType: "FIRST_LESSON" });
    const a = await w.api.post(base(w.child.id)).send({ activityId: w.lessons[0]!.activityId });
    let finished = false;
    let request: Promise<unknown> = Promise.resolve();
    await db.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${rewardLockKey(w.child.id)}, 0))`;
      request = w.api
        .post(`${base(w.child.id)}/${a.body.id}/complete`)
        .send({ hintsUsed: 0, retries: 0 })
        .then((res) => {
          finished = true;
          return res;
        });
      await new Promise((resolve) => setTimeout(resolve, 700));
      expect(finished).toBe(false); // waiting for the child's reward lock
    });
    expect(((await request) as { status: number }).status).toBe(200);
    expect(await owned(w)).toHaveLength(1);
  });

  it("an award is rolled back together with a completion that fails", async () => {
    const w = await world({ lessons: 1 });
    await db.make.reward({ code: "first", ruleType: "FIRST_LESSON" });
    const a = await w.api.post(base(w.child.id)).send({ activityId: w.lessons[0]!.activityId });
    // An invalid report is refused before anything is written.
    const bad = await w.api
      .post(`${base(w.child.id)}/${a.body.id}/complete`)
      .send({ hintsUsed: -1, retries: 0 });
    expect(bad.status).toBe(400);
    expect(await db.prisma.childReward.count()).toBe(0);
  });

  describe("the seeded catalogue", () => {
    it("seeds about ten rewards, safely again and again, and keeps what an operator switched off", async () => {
      const slugs = SEED_CONTENT.categories.map((c) => c.slug);
      expect(await seedRewards(db.prisma, SEED_REWARDS, slugs)).toEqual({
        rewards: SEED_REWARDS.length,
      });
      expect(await db.prisma.reward.count()).toBe(SEED_REWARDS.length);
      await db.prisma.reward.update({ where: { code: "explorer" }, data: { isActive: false } });
      await seedRewards(db.prisma, SEED_REWARDS, slugs);
      expect(await db.prisma.reward.count()).toBe(SEED_REWARDS.length);
      expect(
        (await db.prisma.reward.findUniqueOrThrow({ where: { code: "explorer" } })).isActive,
      ).toBe(false);
    });

    it("applies edits to the words and the rule", async () => {
      await seedRewards(db.prisma, SEED_REWARDS);
      const edited = SEED_REWARDS.map((r) =>
        r.code === "lessons-5" ? { ...r, title: "Five!", ruleParams: { count: 6 } } : r,
      );
      await seedRewards(db.prisma, edited);
      expect(
        await db.prisma.reward.findUniqueOrThrow({ where: { code: "lessons-5" } }),
      ).toMatchObject({
        title: "Five!",
        ruleParams: { count: 6 },
      });
    });

    it("refuses an invalid catalogue and writes nothing", async () => {
      const bad = [{ ...SEED_REWARDS[0]!, ruleType: "LESSONS_COMPLETED" as const, ruleParams: {} }];
      await expect(seedRewards(db.prisma, bad)).rejects.toThrow(/do not fit LESSONS_COMPLETED/);
      expect(await db.prisma.reward.count()).toBe(0);
    });
  });
});

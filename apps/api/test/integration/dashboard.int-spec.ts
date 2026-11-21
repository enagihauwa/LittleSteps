import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const MISSING = "00000000-0000-4000-8000-000000000000";
const summary = (childId: string) => `/api/v1/children/${childId}/dashboard/summary`;

describe("dashboard summary (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  const day = (n: number) => new Date(Date.UTC(2026, 10, n, 10, 0, 0));

  /**
   * A scenario whose answers are worked out by hand (the numbers in the comments), so the test
   * checks the API against the truth rather than against its own logic.
   */
  async function scenario() {
    const parent = await db.make.parent();
    const child = await db.make.child({ parentId: parent.id, ageGroup: "AGE_3" });
    const sibling = await db.make.child({
      parentId: parent.id,
      nickname: "Sib",
      ageGroup: "AGE_3",
    });
    const api = await t.loginAs(parent);

    const alphabet = await db.make.category({ slug: "alphabet", title: "Alphabet", sortOrder: 1 });
    const numbers = await db.make.category({ slug: "numbers", title: "Numbers", sortOrder: 2 });
    const animals = await db.make.category({ slug: "animals", title: "Animals", sortOrder: 3 });
    const hiddenCategory = await db.make.category({
      slug: "hidden",
      sortOrder: 4,
      isPublished: false,
    });

    const a1 = await db.make.lesson({
      categoryId: alphabet.id,
      sortOrder: 1,
      title: "A to C",
      minAgeGroup: "AGE_2",
    });
    const a2 = await db.make.lesson({
      categoryId: alphabet.id,
      sortOrder: 2,
      title: "D to F",
      minAgeGroup: "AGE_3",
    });
    const aTooHard = await db.make.lesson({
      categoryId: alphabet.id,
      sortOrder: 3,
      minAgeGroup: "AGE_5",
    });
    await db.make.lesson({ categoryId: alphabet.id, sortOrder: 4, isPublished: false });
    const n1 = await db.make.lesson({ categoryId: numbers.id, sortOrder: 1, title: "1 to 5" });
    await db.make.lesson({ categoryId: numbers.id, sortOrder: 2, title: "6 to 10" });
    const z1 = await db.make.lesson({ categoryId: animals.id, sortOrder: 1, title: "Farm" });
    const h1 = await db.make.lesson({ categoryId: hiddenCategory.id, sortOrder: 1 });
    const act = async (lessonId: string) => db.make.activity({ lessonId });
    const [actA1, actA2, actATooHard, actN1, actZ1] = [
      await act(a1.id),
      await act(a2.id),
      await act(aTooHard.id),
      await act(n1.id),
      await act(z1.id),
    ];
    await act(h1.id); // a lesson in an unpublished category

    const progress = (
      c: { id: string },
      lessonId: string,
      status: "COMPLETED" | "IN_PROGRESS",
      bestStars: number,
      completedAt?: Date,
    ) =>
      db.make.progress({
        childId: c.id,
        lessonId,
        status,
        bestStars,
        completedAt: completedAt ?? null,
      });
    await progress(child, a1.id, "COMPLETED", 3, day(10)); // counts: 3 stars
    await progress(child, a2.id, "IN_PROGRESS", 1); // counts: 1 star, not completed
    await progress(child, aTooHard.id, "COMPLETED", 3, day(12)); // too hard for AGE_3: ignored
    await progress(child, n1.id, "COMPLETED", 2, day(15)); // counts: 2 stars, newest completion
    await progress(child, h1.id, "COMPLETED", 3, day(16)); // unpublished category: ignored
    await progress(sibling, a1.id, "COMPLETED", 3, day(11)); // someone else's

    const finished = (c: { id: string }, activityId: string, completedAt: Date) =>
      db.make.attempt({ childId: c.id, activityId, status: "COMPLETED", stars: 3, completedAt });
    await finished(child, actA1.id, day(10));
    await finished(child, actA2.id, day(14));
    await finished(child, actN1.id, day(15));
    await finished(child, actATooHard.id, day(9));
    await db.make.attempt({ childId: child.id, activityId: actZ1.id, status: "IN_PROGRESS" }); // started only
    await db.make.attempt({ childId: child.id, activityId: actZ1.id, status: "ABANDONED" });
    await finished(sibling, actZ1.id, day(20)); // the sibling's play must not show

    const r1 = await db.make.reward({ code: "r1", sortOrder: 1 });
    const r2 = await db.make.reward({ code: "r2", sortOrder: 2 });
    await db.make.reward({ code: "r3", sortOrder: 3 });
    const off = await db.make.reward({ code: "off-earned", sortOrder: 4, isActive: false });
    await db.make.reward({ code: "off-unearned", sortOrder: 5, isActive: false });
    await db.make.childReward({ childId: child.id, rewardId: r1.id });
    await db.make.childReward({ childId: child.id, rewardId: off.id });
    await db.make.childReward({ childId: sibling.id, rewardId: r2.id });

    return { parent, child, sibling, api };
  }

  it("needs a login", async () => {
    expect((await t.agent().get(summary(MISSING))).status).toBe(401);
  });

  it("matches the hand-worked scenario exactly", async () => {
    const w = await scenario();
    const res = await w.api.get(summary(w.child.id));
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("private, no-cache");
    expect(res.body).toMatchObject({
      totalStars: 6, // 3 + 1 + 2 (the too-hard and hidden lessons are not counted)
      lessons: { completed: 2, total: 5 }, // alphabet 2 + numbers 2 + animals 1 are playable
      categoriesExplored: 2, // alphabet and numbers; animals was only started or abandoned
      rewards: { earned: 2, total: 4 }, // r1 and the switched-off one earned; shelf = r1, r2, r3, off-earned
    });
    expect(res.body.categories).toEqual([
      {
        slug: "alphabet",
        title: "Alphabet",
        lessonCount: 2,
        completedCount: 1,
        stars: 4,
        explored: true,
      },
      {
        slug: "numbers",
        title: "Numbers",
        lessonCount: 2,
        completedCount: 1,
        stars: 2,
        explored: true,
      },
      {
        slug: "animals",
        title: "Animals",
        lessonCount: 1,
        completedCount: 0,
        stars: 0,
        explored: false,
      },
    ]);
    expect(res.body.lastPlayedAt).toBe(day(15).toISOString()); // the newest finished attempt of this child
    expect(
      res.body.completedLessons.map(
        (l: { title: string; categorySlug: string; bestStars: number; completedAt: string }) => [
          l.title,
          l.categorySlug,
          l.bestStars,
          l.completedAt,
        ],
      ),
    ).toEqual([
      ["1 to 5", "numbers", 2, day(15).toISOString()],
      ["A to C", "alphabet", 3, day(10).toISOString()],
    ]);
  });

  it("a child who has not played gets zeros and an empty list, never an error", async () => {
    const w = await scenario();
    const fresh = await db.make.child({
      parentId: w.parent.id,
      nickname: "New",
      ageGroup: "AGE_3",
    });
    const res = await w.api.get(summary(fresh.id));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      totalStars: 0,
      lessons: { completed: 0, total: 5 },
      categoriesExplored: 0,
      rewards: { earned: 0, total: 3 + 0 }, // the three active rewards, nothing earned
      lastPlayedAt: null,
      completedLessons: [],
    });
    expect(
      res.body.categories.every(
        (c: { stars: number; completedCount: number; explored: boolean }) =>
          c.stars === 0 && c.completedCount === 0 && !c.explored,
      ),
    ).toBe(true);
  });

  it("with no content at all it is zeros and empty lists", async () => {
    const parent = await db.make.parent();
    const child = await db.make.child({ parentId: parent.id });
    const api = await t.loginAs(parent);
    const res = await api.get(summary(child.id));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totalStars: 0,
      lessons: { completed: 0, total: 0 },
      categories: [],
      categoriesExplored: 0,
      rewards: { earned: 0, total: 0 },
      lastPlayedAt: null,
      completedLessons: [],
    });
  });

  it("only counts lessons suited to the child's age group, so an older child sees more", async () => {
    const w = await scenario();
    const older = await db.make.child({
      parentId: w.parent.id,
      nickname: "Big",
      ageGroup: "AGE_5",
    });
    const res = await w.api.get(summary(older.id));
    expect(res.body.lessons.total).toBe(6); // the AGE_5 alphabet lesson is now playable too
    expect(res.body.categories[0].lessonCount).toBe(3);
  });

  it("another child's progress never shows (a sibling's stars, play and rewards are separate)", async () => {
    const w = await scenario();
    const res = await w.api.get(summary(w.sibling.id));
    expect(res.body).toMatchObject({
      totalStars: 3,
      lessons: { completed: 1 },
      rewards: { earned: 1 },
    });
    expect(res.body.lastPlayedAt).toBe(day(20).toISOString());
    expect(res.body.completedLessons.map((l: { title: string }) => l.title)).toEqual(["A to C"]);
  });

  it("an abandoned or merely started attempt does not count as exploring or as the last play", async () => {
    const parent = await db.make.parent();
    const child = await db.make.child({ parentId: parent.id });
    const api = await t.loginAs(parent);
    const category = await db.make.category({ slug: "alphabet" });
    const lesson = await db.make.lesson({ categoryId: category.id });
    const activity = await db.make.activity({ lessonId: lesson.id });
    await db.make.attempt({ childId: child.id, activityId: activity.id, status: "IN_PROGRESS" });
    await db.make.attempt({ childId: child.id, activityId: activity.id, status: "ABANDONED" });
    const res = await api.get(summary(child.id));
    expect(res.body.categoriesExplored).toBe(0);
    expect(res.body.lastPlayedAt).toBeNull();
  });

  it("stays correct with a larger library (many categories and lessons)", async () => {
    const parent = await db.make.parent();
    const child = await db.make.child({ parentId: parent.id, ageGroup: "AGE_5" });
    const api = await t.loginAs(parent);
    let completed = 0;
    let stars = 0;
    for (let c = 1; c <= 5; c++) {
      const category = await db.make.category({ slug: `cat-${c}`, sortOrder: c });
      for (let l = 1; l <= 8; l++) {
        const lesson = await db.make.lesson({ categoryId: category.id, sortOrder: l });
        if (l % 2 === 0) {
          const s = (l % 3) + 1;
          await db.make.progress({
            childId: child.id,
            lessonId: lesson.id,
            status: "COMPLETED",
            bestStars: s,
            completedAt: day(l),
          });
          completed++;
          stars += s;
        }
      }
    }
    const res = await api.get(summary(child.id));
    expect(res.body).toMatchObject({ totalStars: stars, lessons: { completed, total: 40 } });
    expect(res.body.completedLessons).toHaveLength(completed);
  });

  it("another parent's child, a missing child and a malformed id are the same 404", async () => {
    const w = await scenario();
    const other = await t.loginAs(await db.make.parent());
    for (const [api, id] of [
      [other, w.child.id],
      [w.api, MISSING],
      [w.api, "not-a-uuid"],
    ] as const) {
      const res = await api.get(summary(id));
      expect(res.status).toBe(404);
      expect(res.body.code).toBe("NOT_FOUND");
      expect(JSON.stringify(res.body)).not.toContain("Alphabet");
    }
  });
});

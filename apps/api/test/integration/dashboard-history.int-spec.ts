import { BANNED_CLAIM_WORDS, PRACTICE_DISCLAIMER } from "../../src/dashboard/practice-rules";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const MISSING = "00000000-0000-4000-8000-000000000000";
const history = (childId: string, query = "") =>
  `/api/v1/children/${childId}/dashboard/history${query}`;
const practice = (childId: string) => `/api/v1/children/${childId}/dashboard/practice`;

describe("dashboard history and practice ideas (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  const at = (minutes: number) => new Date(Date.UTC(2026, 10, 1, 8, minutes, 0));

  async function base(ageGroup: "AGE_2" | "AGE_3" | "AGE_5" = "AGE_3") {
    const parent = await db.make.parent();
    const child = await db.make.child({ parentId: parent.id, ageGroup });
    const api = await t.loginAs(parent);
    return { parent, child, api };
  }
  const finished = (
    childId: string,
    activityId: string,
    completedAt: Date,
    over: { stars?: number; hintsUsed?: number; retries?: number } = {},
  ) =>
    db.make.attempt({
      childId,
      activityId,
      status: "COMPLETED",
      stars: over.stars ?? 3,
      hintsUsed: over.hintsUsed ?? 0,
      retries: over.retries ?? 0,
      completedAt,
    });

  describe("history", () => {
    it("needs a login", async () => {
      expect((await t.agent().get(history(MISSING))).status).toBe(401);
      expect((await t.agent().get(practice(MISSING))).status).toBe(401);
    });

    it("lists finished activities newest first, with the date, stars, activity, lesson and category", async () => {
      const w = await base();
      const category = await db.make.category({ slug: "alphabet", title: "Alphabet" });
      const lesson = await db.make.lesson({ categoryId: category.id, title: "A to C" });
      const a1 = await db.make.activity({
        lessonId: lesson.id,
        title: "Meet the letters",
        type: "FLASHCARD",
      });
      const a2 = await db.make.activity({
        lessonId: lesson.id,
        title: "Find the picture",
        type: "PICTURE_RECOGNITION",
      });
      await finished(w.child.id, a1.id, at(1), { stars: 3 });
      await finished(w.child.id, a2.id, at(5), { stars: 2, hintsUsed: 1, retries: 2 });
      const res = await w.api.get(history(w.child.id));
      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("private, no-cache");
      expect(res.body).toMatchObject({ page: 1, pageSize: 20, total: 2 });
      expect(res.body.items).toHaveLength(2);
      expect(res.body.items[0]).toMatchObject({
        completedAt: at(5).toISOString(),
        stars: 2,
        hintsUsed: 1,
        retries: 2,
        activity: { id: a2.id, title: "Find the picture", type: "PICTURE_RECOGNITION" },
        lessonTitle: "A to C",
        categorySlug: "alphabet",
        categoryTitle: "Alphabet",
      });
      expect(res.body.items[1].completedAt).toBe(at(1).toISOString());
    });

    it("pages are correct: no overlap, no gaps, in order, with the total and a short last page", async () => {
      const w = await base();
      const category = await db.make.category();
      const lesson = await db.make.lesson({ categoryId: category.id });
      const activity = await db.make.activity({ lessonId: lesson.id });
      for (let i = 1; i <= 25; i++) await finished(w.child.id, activity.id, at(i));
      const seen: string[] = [];
      for (const [page, expected] of [
        [1, 10],
        [2, 10],
        [3, 5],
      ] as const) {
        const res = await w.api.get(history(w.child.id, `?page=${page}&pageSize=10`));
        expect(res.body).toMatchObject({ page, pageSize: 10, total: 25 });
        expect(res.body.items).toHaveLength(expected);
        seen.push(...res.body.items.map((i: { completedAt: string }) => i.completedAt));
      }
      const expectedOrder = Array.from({ length: 25 }, (_, k) => at(25 - k).toISOString());
      expect(seen).toEqual(expectedOrder);
    });

    it("attempts finished at the very same moment never repeat or skip across pages", async () => {
      const w = await base();
      const category = await db.make.category();
      const lesson = await db.make.lesson({ categoryId: category.id });
      const activity = await db.make.activity({ lessonId: lesson.id });
      for (let i = 0; i < 7; i++) await finished(w.child.id, activity.id, at(1));
      const ids: string[] = [];
      for (const page of [1, 2, 3, 4]) {
        const res = await w.api.get(history(w.child.id, `?page=${page}&pageSize=2`));
        ids.push(...res.body.items.map((i: { attemptId: string }) => i.attemptId));
      }
      expect(ids).toHaveLength(7);
      expect(new Set(ids).size).toBe(7);
    });

    it("a page past the end is an empty list with the total, and the defaults are page 1 of 20", async () => {
      const w = await base();
      const category = await db.make.category();
      const lesson = await db.make.lesson({ categoryId: category.id });
      const activity = await db.make.activity({ lessonId: lesson.id });
      for (let i = 1; i <= 3; i++) await finished(w.child.id, activity.id, at(i));
      const past = await w.api.get(history(w.child.id, "?page=9"));
      expect(past.body).toMatchObject({ items: [], page: 9, pageSize: 20, total: 3 });
      const none = await db.make.child({ parentId: w.parent.id, nickname: "None" });
      expect((await w.api.get(history(none.id))).body).toEqual({
        items: [],
        page: 1,
        pageSize: 20,
        total: 0,
      });
    });

    it("lists only finished activities, only this child's", async () => {
      const w = await base();
      const sibling = await db.make.child({ parentId: w.parent.id, nickname: "Sib" });
      const category = await db.make.category();
      const lesson = await db.make.lesson({ categoryId: category.id });
      const activity = await db.make.activity({ lessonId: lesson.id });
      await finished(w.child.id, activity.id, at(1));
      await db.make.attempt({
        childId: w.child.id,
        activityId: activity.id,
        status: "IN_PROGRESS",
      });
      await db.make.attempt({ childId: w.child.id, activityId: activity.id, status: "ABANDONED" });
      await finished(sibling.id, activity.id, at(2));
      const res = await w.api.get(history(w.child.id));
      expect(res.body.total).toBe(1);
      expect(res.body.items).toHaveLength(1);
    });

    it.each([
      ["page=0"],
      ["page=-1"],
      ["page=abc"],
      ["page=1.5"],
      ["pageSize=0"],
      ["pageSize=101"],
      ["pageSize=ten"],
      ["extra=1"],
    ])("refuses a bad query (%s) with a 400", async (query) => {
      const w = await base();
      const res = await w.api.get(history(w.child.id, `?${query}`));
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_FAILED");
    });

    it("another parent's child, a missing child and a malformed id are the same 404", async () => {
      const w = await base();
      const other = await t.loginAs(await db.make.parent());
      for (const [api, id] of [
        [other, w.child.id],
        [w.api, MISSING],
        [w.api, "not-a-uuid"],
      ] as const) {
        const res = await api.get(history(id));
        expect(res.status).toBe(404);
        expect(res.body.code).toBe("NOT_FOUND");
      }
    });
  });

  describe("practice ideas", () => {
    /** Lessons and attempts worked out by hand so each rule's answer is known in advance. */
    async function fixtures() {
      const w = await base("AGE_3");
      const alphabet = await db.make.category({
        slug: "alphabet",
        title: "Alphabet",
        sortOrder: 1,
      });
      const numbers = await db.make.category({ slug: "numbers", title: "Numbers", sortOrder: 2 });
      const animals = await db.make.category({ slug: "animals", title: "Animals", sortOrder: 3 });
      const colours = await db.make.category({ slug: "colours", title: "Colours", sortOrder: 4 });

      const needy = await db.make.lesson({
        categoryId: alphabet.id,
        sortOrder: 1,
        title: "Letters A to C",
      });
      const half = await db.make.lesson({
        categoryId: alphabet.id,
        sortOrder: 2,
        title: "Letters D to F",
      });
      await db.make.lesson({ categoryId: numbers.id, sortOrder: 1, title: "Numbers 1 to 5" }); // never played
      await db.make.lesson({
        categoryId: animals.id,
        sortOrder: 1,
        title: "Wild",
        minAgeGroup: "AGE_5",
      }); // too hard
      await db.make.lesson({
        categoryId: colours.id,
        sortOrder: 1,
        title: "Hidden",
        isPublished: false,
      });

      const needyActs = [
        await db.make.activity({ lessonId: needy.id, sortOrder: 1 }),
        await db.make.activity({ lessonId: needy.id, sortOrder: 2 }),
        await db.make.activity({ lessonId: needy.id, sortOrder: 3 }),
      ];
      const halfActs = [
        await db.make.activity({ lessonId: half.id, sortOrder: 1 }),
        await db.make.activity({ lessonId: half.id, sortOrder: 2 }),
      ];
      // Letters A to C: three finished attempts with 3 + 2 + 2 = 7 wrong tries and hints (2.3 each).
      await finished(w.child.id, needyActs[0]!.id, at(1), { hintsUsed: 1, retries: 2 });
      await finished(w.child.id, needyActs[1]!.id, at(2), { hintsUsed: 1, retries: 1 });
      await finished(w.child.id, needyActs[2]!.id, at(3), { hintsUsed: 0, retries: 2 });
      await db.make.progress({
        childId: w.child.id,
        lessonId: needy.id,
        status: "COMPLETED",
        bestStars: 2,
        completedAt: at(3),
      });
      // Letters D to F: one of two activities finished, the lesson in progress.
      await finished(w.child.id, halfActs[0]!.id, at(4));
      await db.make.progress({
        childId: w.child.id,
        lessonId: half.id,
        status: "IN_PROGRESS",
        bestStars: 1,
      });
      return { ...w, needy, half };
    }

    it("gives nothing while there is too little play, but still carries the disclaimer", async () => {
      const w = await base();
      const category = await db.make.category();
      const lesson = await db.make.lesson({ categoryId: category.id });
      const activity = await db.make.activity({ lessonId: lesson.id });
      await finished(w.child.id, activity.id, at(1), { hintsUsed: 9, retries: 9 });
      await finished(w.child.id, activity.id, at(2), { hintsUsed: 9, retries: 9 });
      const res = await w.api.get(practice(w.child.id));
      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("private, no-cache");
      expect(res.body).toEqual({ disclaimer: PRACTICE_DISCLAIMER, suggestions: [] });
      const fresh = await db.make.child({ parentId: w.parent.id, nickname: "Fresh" });
      expect((await w.api.get(practice(fresh.id))).body.suggestions).toEqual([]);
    });

    it("suggests exactly what the hand-built fixtures call for, with neutral reasons and the counts behind each", async () => {
      const w = await fixtures();
      const res = await w.api.get(practice(w.child.id));
      expect(res.status).toBe(200);
      expect(res.body.disclaimer).toBe(PRACTICE_DISCLAIMER);
      expect(res.body.suggestions).toEqual([
        {
          kind: "PLAY_AGAIN",
          categorySlug: "alphabet",
          categoryTitle: "Alphabet",
          lessonId: w.needy.id,
          lessonTitle: "Letters A to C",
          reason:
            "Letters A to C has had a few hints and second tries. Playing it again together could be fun.",
          basedOn: { attempts: 3, helpPerAttempt: 2.3 },
        },
        {
          kind: "FINISH_LESSON",
          categorySlug: "alphabet",
          categoryTitle: "Alphabet",
          lessonId: w.half.id,
          lessonTitle: "Letters D to F",
          reason:
            "Letters D to F is part of the way through. Finishing it could be a nice next step.",
          basedOn: { activitiesFinished: 1, activitiesTotal: 2 },
        },
        {
          kind: "TRY_CATEGORY",
          categorySlug: "numbers",
          categoryTitle: "Numbers",
          lessonId: null,
          lessonTitle: null,
          reason: "Numbers has not been tried yet. It could be fun to look at it together.",
          basedOn: { attempts: 0, lessons: 1 },
        },
      ]);
    });

    it("ignores categories with nothing for this child (too hard or unpublished lessons) and is reproducible", async () => {
      const w = await fixtures();
      const first = await w.api.get(practice(w.child.id));
      const second = await w.api.get(practice(w.child.id));
      expect(second.body).toEqual(first.body);
      const slugs = first.body.suggestions.map((s: { categorySlug: string }) => s.categorySlug);
      expect(slugs).not.toContain("animals");
      expect(slugs).not.toContain("colours");
    });

    it("an older child gets the older lesson's category as an idea too", async () => {
      const w = await fixtures();
      const older = await db.make.child({
        parentId: w.parent.id,
        nickname: "Big",
        ageGroup: "AGE_5",
      });
      const activity = await db.make.activity({ lessonId: w.needy.id, sortOrder: 9 });
      for (let i = 0; i < 3; i++) await finished(older.id, activity.id, at(10 + i));
      const res = await w.api.get(practice(older.id));
      const slugs = res.body.suggestions.map((s: { categorySlug: string }) => s.categorySlug);
      expect(slugs).toContain("animals");
    });

    it("one child's play never shapes another child's ideas", async () => {
      const w = await fixtures();
      const sibling = await db.make.child({
        parentId: w.parent.id,
        nickname: "Sib",
        ageGroup: "AGE_3",
      });
      expect((await w.api.get(practice(sibling.id))).body.suggestions).toEqual([]);
    });

    it("never uses a claim about development or ability, and shows no numbers in its words", async () => {
      const w = await fixtures();
      const res = await w.api.get(practice(w.child.id));
      const texts = [
        res.body.disclaimer,
        ...res.body.suggestions.map((s: { reason: string }) => s.reason),
      ];
      for (const text of texts) {
        const words: string[] = text.toLowerCase().match(/[a-z']+/g) ?? [];
        for (const banned of BANNED_CLAIM_WORDS) expect(words).not.toContain(banned);
        expect(text).not.toMatch(/\d/);
      }
    });

    it("another parent's child, a missing child and a malformed id are the same 404", async () => {
      const w = await fixtures();
      const other = await t.loginAs(await db.make.parent());
      for (const [api, id] of [
        [other, w.child.id],
        [w.api, MISSING],
        [w.api, "not-a-uuid"],
      ] as const) {
        const res = await api.get(practice(id));
        expect(res.status).toBe(404);
        expect(JSON.stringify(res.body)).not.toContain("Letters");
      }
    });
  });
});

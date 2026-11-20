import { type SeedContent } from "@littlesteps/shared";

import { SEED_CONTENT } from "../../../../prisma/seed-data";
import { seedContent } from "../../src/seed/seed-content";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

describe("seeding learning content (real PostgreSQL)", () => {
  const db = useTestDatabase();

  const counts = async () => ({
    categories: await db.prisma.category.count(),
    lessons: await db.prisma.lesson.count(),
    activities: await db.prisma.activity.count(),
    questions: await db.prisma.question.count(),
    options: await db.prisma.answerOption.count(),
  });

  it("writes all five categories", async () => {
    const summary = await seedContent(db.prisma, SEED_CONTENT);
    expect(summary).toEqual({
      categories: 5,
      lessons: 24,
      activities: 84,
      questions: 267,
      options: 592,
    });
    expect(await counts()).toEqual(summary);
  });

  it("running it again changes nothing and duplicates nothing", async () => {
    await seedContent(db.prisma, SEED_CONTENT);
    const before = await counts();
    const ids = (await db.prisma.activity.findMany({ select: { id: true } }))
      .map((a) => a.id)
      .sort();
    await seedContent(db.prisma, SEED_CONTENT);
    expect(await counts()).toEqual(before);
    const after = (await db.prisma.activity.findMany({ select: { id: true } }))
      .map((a) => a.id)
      .sort();
    expect(after).toEqual(ids);
  });

  it("applies edits, and removes questions and options that were taken out", async () => {
    await seedContent(db.prisma, SEED_CONTENT);
    const edited: SeedContent = structuredClone(SEED_CONTENT);
    const lesson = edited.categories[0]!.lessons[0]!;
    lesson.title = "Edited title";
    const picture = lesson.activities[1]!;
    picture.questions.pop();
    await seedContent(db.prisma, edited);

    expect((await db.prisma.lesson.findFirstOrThrow({ where: { slug: "a-to-c" } })).title).toBe(
      "Edited title",
    );
    expect((await counts()).questions).toBe(266);
    expect((await counts()).options).toBe(589);
  });

  it("refuses invalid content and writes nothing", async () => {
    const bad: SeedContent = structuredClone(SEED_CONTENT);
    bad.categories[0]!.lessons[0]!.activities[1]!.questions[0]!.options![0]!.mediaKey =
      "unknown.key";
    await expect(seedContent(db.prisma, bad)).rejects.toThrow(/unknown mediaKey "unknown.key"/);
    expect((await counts()).categories).toBe(0);
  });

  describe("as the API serves it", () => {
    let t: TestApp;
    beforeAll(async () => {
      t = await createTestApp();
    });
    afterAll(async () => {
      await t.close();
    });

    it("a child sees the categories, the alphabet's nine lessons, and an activity with a single right answer", async () => {
      await seedContent(db.prisma, SEED_CONTENT);
      const parent = await db.make.parent();
      const child = await db.make.child({ parentId: parent.id, ageGroup: "AGE_2" });
      const api = await t.loginAs(parent);

      const categories = await api.get(`/api/v1/children/${child.id}/categories`);
      expect(categories.body).toEqual([
        expect.objectContaining({ slug: "alphabet", lessonCount: 9, completedCount: 0 }),
        // A 2-year-old only sees the first numbers lesson.
        expect.objectContaining({ slug: "numbers", lessonCount: 1, completedCount: 0 }),
        // Sorting is for 3-year-olds and up.
        expect.objectContaining({ slug: "colours-shapes", lessonCount: 3, completedCount: 0 }),
        // Wild animals are for 3-year-olds and up.
        expect.objectContaining({ slug: "animals", lessonCount: 2, completedCount: 0 }),
        // Getting around (transport) is for 3-year-olds and up.
        expect.objectContaining({ slug: "objects", lessonCount: 3, completedCount: 0 }),
      ]);
      const lessons = await api.get(`/api/v1/children/${child.id}/categories/alphabet/lessons`);
      expect(lessons.body.map((l: { slug: string }) => l.slug)[8]).toBe("y-to-z");

      const lesson = await api.get(`/api/v1/lessons/${lessons.body[0].id}`);
      expect(lesson.body.activities.map((a: { type: string }) => a.type)).toEqual([
        "FLASHCARD",
        "PICTURE_RECOGNITION",
        "MATCHING",
      ]);
      const pictureId = lesson.body.activities[1].id;
      const activity = await api.get(`/api/v1/activities/${pictureId}`);
      expect(activity.body.config).toEqual({ shuffleOptions: true });
      for (const q of activity.body.questions) {
        expect(q.options.filter((o: { isCorrect: boolean }) => o.isCorrect)).toHaveLength(1);
      }
    });
  });
});

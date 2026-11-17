import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const MISSING = "00000000-0000-4000-8000-000000000000";

describe("activity content API (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  async function setup(published = { category: true, lesson: true }) {
    const api = await t.loginAs(await db.make.parent());
    const category = await db.make.category({ isPublished: published.category });
    const lesson = await db.make.lesson({
      categoryId: category.id,
      isPublished: published.lesson,
    });
    return { api, lesson };
  }

  it("needs a login", async () => {
    expect((await t.agent().get(`/api/v1/activities/${MISSING}`)).status).toBe(401);
  });

  it("returns the activity with ordered questions and options, correctness and cache header", async () => {
    const { api, lesson } = await setup();
    const activity = await db.make.activity({
      lessonId: lesson.id,
      type: "MATCHING",
      instruction: "Match the pairs",
      audioKey: "chime",
      config: { pairs: 2 },
    });
    await db.make.question({
      activityId: activity.id,
      sortOrder: 2,
      prompt: "Second",
      options: [{ label: "x" }],
    });
    await db.make.question({
      activityId: activity.id,
      sortOrder: 1,
      prompt: "First",
      options: [
        { label: "Right", isCorrect: true, matchGroup: "g1" },
        { label: "Wrong", isCorrect: false, matchGroup: "g2" },
      ],
    });

    const res = await api.get(`/api/v1/activities/${activity.id}`);
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("private, max-age=300");
    expect(res.body).toMatchObject({
      id: activity.id,
      lessonId: lesson.id,
      type: "MATCHING",
      instruction: "Match the pairs",
      audioKey: "chime",
      config: { pairs: 2 },
    });
    expect(res.body.questions.map((q: { prompt: string }) => q.prompt)).toEqual([
      "First",
      "Second",
    ]);
    expect(res.body.questions[0].options).toEqual([
      expect.objectContaining({ label: "Right", isCorrect: true, matchGroup: "g1" }),
      expect.objectContaining({ label: "Wrong", isCorrect: false, matchGroup: "g2" }),
    ]);
    expect(Object.keys(res.body.questions[0].options[0]).sort()).toEqual([
      "audioKey",
      "id",
      "isCorrect",
      "label",
      "matchGroup",
      "mediaKey",
    ]);
  });

  it("fills in config defaults for the activity type", async () => {
    const { api, lesson } = await setup();
    const activity = await db.make.activity({
      lessonId: lesson.id,
      type: "MULTIPLE_CHOICE",
      config: {},
    });
    const res = await api.get(`/api/v1/activities/${activity.id}`);
    expect(res.body.config).toEqual({ shuffleOptions: true });
  });

  it("an unpublished activity, lesson or category, a missing id and a bad id are all 404", async () => {
    const hiddenActivity = await setup();
    const a1 = await db.make.activity({ lessonId: hiddenActivity.lesson.id, isPublished: false });
    const hiddenLesson = await setup({ category: true, lesson: false });
    const a2 = await db.make.activity({ lessonId: hiddenLesson.lesson.id });
    const hiddenCategory = await setup({ category: false, lesson: true });
    const a3 = await db.make.activity({ lessonId: hiddenCategory.lesson.id });
    const api = hiddenActivity.api;
    for (const id of [a1.id, a2.id, a3.id, MISSING, "not-a-uuid"]) {
      expect((await api.get(`/api/v1/activities/${id}`)).status).toBe(404);
    }
  });

  it("a stored config that does not match its type is a plain 500 with no details", async () => {
    const { api, lesson } = await setup();
    const activity = await db.make.activity({
      lessonId: lesson.id,
      type: "PUZZLE",
      config: { pieces: 5, secret: "x" },
    });
    const res = await api.get(`/api/v1/activities/${activity.id}`);
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toMatch(/pieces|secret|zod/i);
  });
});

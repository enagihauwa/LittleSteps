import { allowedAgeGroups } from "../../src/categories/categories.service";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const MISSING = "00000000-0000-4000-8000-000000000000";

describe("content read API (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  /** One parent with one child of the given age, plus two categories of lessons. */
  async function world(ageGroup: "AGE_2" | "AGE_3" | "AGE_4" | "AGE_5" = "AGE_3") {
    const parent = await db.make.parent();
    const child = await db.make.child({ parentId: parent.id, ageGroup });
    const api = await t.loginAs(parent);
    const alphabet = await db.make.category({ slug: "alphabet", sortOrder: 1 });
    const hidden = await db.make.category({ slug: "hidden", sortOrder: 2, isPublished: false });
    const numbers = await db.make.category({ slug: "numbers", sortOrder: 3 });
    return { parent, child, api, alphabet, hidden, numbers };
  }

  it("unit: a child may see content for their own age group and younger", () => {
    expect(allowedAgeGroups("AGE_2")).toEqual(["AGE_2"]);
    expect(allowedAgeGroups("AGE_4")).toEqual(["AGE_2", "AGE_3", "AGE_4"]);
  });

  it("needs a login on every route", async () => {
    const api = t.agent();
    expect((await api.get(`/api/v1/children/${MISSING}/categories`)).status).toBe(401);
    expect((await api.get(`/api/v1/children/${MISSING}/categories/a/lessons`)).status).toBe(401);
    expect((await api.get(`/api/v1/lessons/${MISSING}`)).status).toBe(401);
  });

  describe("categories", () => {
    it("lists published categories in order, with age-filtered lesson counts and completions", async () => {
      const w = await world("AGE_3");
      const a = await db.make.lesson({ categoryId: w.alphabet.id, sortOrder: 1 });
      const b = await db.make.lesson({ categoryId: w.alphabet.id, sortOrder: 2 });
      await db.make.lesson({ categoryId: w.alphabet.id, sortOrder: 3, minAgeGroup: "AGE_5" });
      await db.make.lesson({ categoryId: w.alphabet.id, sortOrder: 4, isPublished: false });
      await db.make.progress({
        childId: w.child.id,
        lessonId: a.id,
        status: "COMPLETED",
        completedAt: new Date(),
      });
      await db.make.progress({ childId: w.child.id, lessonId: b.id, status: "IN_PROGRESS" });

      const res = await w.api.get(`/api/v1/children/${w.child.id}/categories`);
      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("private, no-cache");
      expect(res.body.map((c: { slug: string }) => c.slug)).toEqual(["alphabet", "numbers"]);
      expect(res.body[0]).toMatchObject({ slug: "alphabet", lessonCount: 2, completedCount: 1 });
      expect(res.body[1]).toMatchObject({ slug: "numbers", lessonCount: 0, completedCount: 0 });
    });

    it("does not count another child's progress", async () => {
      const w = await world();
      const lesson = await db.make.lesson({ categoryId: w.alphabet.id });
      const sibling = await db.make.child({ parentId: w.parent.id, nickname: "Sib" });
      await db.make.progress({
        childId: sibling.id,
        lessonId: lesson.id,
        status: "COMPLETED",
        completedAt: new Date(),
      });
      const res = await w.api.get(`/api/v1/children/${w.child.id}/categories`);
      expect(res.body[0]).toMatchObject({ lessonCount: 1, completedCount: 0 });
    });
  });

  describe("lessons of a category", () => {
    it("returns only published, age-suited lessons in sort order with status and best stars", async () => {
      const w = await world("AGE_4");
      const second = await db.make.lesson({ categoryId: w.alphabet.id, sortOrder: 2, title: "B" });
      const first = await db.make.lesson({ categoryId: w.alphabet.id, sortOrder: 1, title: "A" });
      await db.make.lesson({ categoryId: w.alphabet.id, sortOrder: 3, minAgeGroup: "AGE_5" });
      await db.make.lesson({ categoryId: w.alphabet.id, sortOrder: 4, isPublished: false });
      await db.make.progress({
        childId: w.child.id,
        lessonId: first.id,
        status: "COMPLETED",
        completedAt: new Date(),
        bestStars: 3,
      });

      const res = await w.api.get(`/api/v1/children/${w.child.id}/categories/alphabet/lessons`);
      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("private, no-cache");
      expect(res.body).toHaveLength(2);
      expect(res.body[0]).toMatchObject({
        id: first.id,
        status: "COMPLETED",
        bestStars: 3,
      });
      expect(res.body[1]).toMatchObject({ id: second.id, status: "NOT_STARTED", bestStars: 0 });
    });

    it("a 2-year-old never sees lessons for older children", async () => {
      const w = await world("AGE_2");
      await db.make.lesson({ categoryId: w.alphabet.id, sortOrder: 1, minAgeGroup: "AGE_3" });
      const res = await w.api.get(`/api/v1/children/${w.child.id}/categories/alphabet/lessons`);
      expect(res.body).toEqual([]);
    });

    it("an unknown or unpublished category is 404", async () => {
      const w = await world();
      const url = `/api/v1/children/${w.child.id}/categories`;
      expect((await w.api.get(`${url}/nope/lessons`)).status).toBe(404);
      expect((await w.api.get(`${url}/hidden/lessons`)).status).toBe(404);
    });
  });

  describe("another parent's child", () => {
    it("is a 404 on both child routes", async () => {
      const w = await world();
      const stranger = await t.loginAs(await db.make.parent());
      const base = `/api/v1/children/${w.child.id}/categories`;
      expect((await stranger.get(base)).status).toBe(404);
      expect((await stranger.get(`${base}/alphabet/lessons`)).status).toBe(404);
    });
  });

  describe("GET /lessons/:lessonId", () => {
    it("returns a lesson with its published activities in order", async () => {
      const w = await world();
      const lesson = await db.make.lesson({ categoryId: w.alphabet.id });
      const second = await db.make.activity({ lessonId: lesson.id, sortOrder: 2, title: "Two" });
      const first = await db.make.activity({
        lessonId: lesson.id,
        sortOrder: 1,
        title: "One",
        type: "FLASHCARD",
      });
      await db.make.activity({ lessonId: lesson.id, sortOrder: 3, isPublished: false });

      const res = await w.api.get(`/api/v1/lessons/${lesson.id}`);
      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("private, max-age=300");
      expect(res.body.activities).toEqual([
        { id: first.id, type: "FLASHCARD", title: "One" },
        { id: second.id, type: "MULTIPLE_CHOICE", title: "Two" },
      ]);
    });

    it("an unpublished lesson, a lesson in an unpublished category, and bad ids are 404", async () => {
      const w = await world();
      const off = await db.make.lesson({ categoryId: w.alphabet.id, isPublished: false });
      const inHidden = await db.make.lesson({ categoryId: w.hidden.id });
      for (const id of [off.id, inHidden.id, MISSING, "not-a-uuid"]) {
        expect((await w.api.get(`/api/v1/lessons/${id}`)).status).toBe(404);
      }
    });
  });
});

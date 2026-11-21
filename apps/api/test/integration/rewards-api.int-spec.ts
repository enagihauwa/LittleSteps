import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const MISSING = "00000000-0000-4000-8000-000000000000";
const shelf = (childId: string) => `/api/v1/children/${childId}/rewards`;

describe("the child's reward shelf (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  async function world() {
    const parent = await db.make.parent();
    const child = await db.make.child({ parentId: parent.id });
    const api = await t.loginAs(parent);
    return { parent, child, api };
  }
  type Item = { code: string; earnedAt: string | null };

  it("needs a login", async () => {
    expect((await t.agent().get(shelf(MISSING))).status).toBe(401);
  });

  it("lists the active catalogue in order, nothing earned yet, with words and a picture key", async () => {
    const w = await world();
    await db.make.reward({
      code: "second",
      title: "Second",
      sortOrder: 2,
      iconKey: "rocket",
      type: "MILESTONE",
    });
    await db.make.reward({
      code: "first",
      title: "First",
      sortOrder: 1,
      description: "You did it.",
    });
    const res = await w.api.get(shelf(w.child.id));
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("private, no-cache");
    expect(res.body.map((r: Item) => r.code)).toEqual(["first", "second"]);
    expect(res.body[0]).toEqual({
      code: "first",
      title: "First",
      description: "You did it.",
      type: "BADGE",
      iconKey: "badge.test",
      earnedAt: null,
    });
    expect(res.body[1]).toMatchObject({ type: "MILESTONE", iconKey: "rocket", earnedAt: null });
  });

  it("an empty catalogue is an empty shelf, not an error", async () => {
    const w = await world();
    const res = await w.api.get(shelf(w.child.id));
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("shows when a reward was earned, and only for this child", async () => {
    const w = await world();
    const sibling = await db.make.child({ parentId: w.parent.id, nickname: "Sib" });
    const first = await db.make.reward({ code: "first", sortOrder: 1 });
    await db.make.reward({ code: "second", sortOrder: 2 });
    await db.make.childReward({ childId: w.child.id, rewardId: first.id });
    const mine = await w.api.get(shelf(w.child.id));
    expect(mine.body.map((r: Item) => [r.code, r.earnedAt !== null])).toEqual([
      ["first", true],
      ["second", false],
    ]);
    expect(new Date(mine.body[0].earnedAt).getTime()).toBeLessThanOrEqual(Date.now());
    const theirs = await w.api.get(shelf(sibling.id));
    expect(theirs.body.every((r: Item) => r.earnedAt === null)).toBe(true);
  });

  it("hides a switched-off reward that was never earned, but keeps one that was (nothing earned is taken away)", async () => {
    const w = await world();
    const earned = await db.make.reward({ code: "earned-then-off", sortOrder: 1, isActive: false });
    await db.make.reward({ code: "never-earned-off", sortOrder: 2, isActive: false });
    await db.make.reward({ code: "on", sortOrder: 3 });
    await db.make.childReward({ childId: w.child.id, rewardId: earned.id });
    const res = await w.api.get(shelf(w.child.id));
    expect(res.body.map((r: Item) => r.code)).toEqual(["earned-then-off", "on"]);
    expect(res.body[0].earnedAt).not.toBeNull();
  });

  it("another parent's child, and a malformed or missing id, are the same 404 and show nothing", async () => {
    const w = await world();
    await db.make.reward({ code: "first" });
    const other = await t.loginAs(await db.make.parent());
    for (const [api, id] of [
      [other, w.child.id],
      [w.api, MISSING],
      [w.api, "not-a-uuid"],
    ] as const) {
      const res = await api.get(shelf(id));
      expect(res.status).toBe(404);
      expect(res.body.code).toBe("NOT_FOUND");
      expect(JSON.stringify(res.body)).not.toContain("first");
    }
  });

  it("is in step with the attempt response: a reward just earned is on the shelf, and reported once as new", async () => {
    const w = await world();
    const category = await db.make.category();
    const lesson = await db.make.lesson({ categoryId: category.id });
    const activity = await db.make.activity({ lessonId: lesson.id });
    await db.make.question({ activityId: activity.id });
    await db.make.reward({ code: "first-lesson", ruleType: "FIRST_LESSON" });

    const start = await w.api
      .post(`/api/v1/children/${w.child.id}/attempts`)
      .send({ activityId: activity.id });
    const done = await w.api
      .post(`/api/v1/children/${w.child.id}/attempts/${start.body.id}/complete`)
      .send({ hintsUsed: 0, retries: 0 });
    expect(done.body.newRewards.map((r: { code: string }) => r.code)).toEqual(["first-lesson"]);
    const res = await w.api.get(shelf(w.child.id));
    expect(res.body[0]).toMatchObject({ code: "first-lesson" });
    expect(res.body[0].earnedAt).not.toBeNull();

    // A later attempt does not report it as new again.
    const again = await w.api
      .post(`/api/v1/children/${w.child.id}/attempts`)
      .send({ activityId: activity.id });
    const second = await w.api
      .post(`/api/v1/children/${w.child.id}/attempts/${again.body.id}/complete`)
      .send({ hintsUsed: 0, retries: 0 });
    expect(second.body.newRewards).toEqual([]);
  });
});

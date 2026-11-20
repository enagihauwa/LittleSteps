import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const MISSING = "00000000-0000-4000-8000-000000000000";
const base = (childId: string) => `/api/v1/children/${childId}/attempts`;

describe("activity attempts and server-side scoring (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  /** A parent with a child, and a published lesson with a 3-question quiz. */
  async function world(
    opts: {
      ageGroup?: "AGE_2" | "AGE_3" | "AGE_4" | "AGE_5";
      minAgeGroup?: "AGE_2" | "AGE_5";
    } = {},
  ) {
    const parent = await db.make.parent();
    const child = await db.make.child({ parentId: parent.id, ageGroup: opts.ageGroup ?? "AGE_3" });
    const api = await t.loginAs(parent);
    const category = await db.make.category();
    const lesson = await db.make.lesson({
      categoryId: category.id,
      minAgeGroup: opts.minAgeGroup ?? "AGE_2",
    });
    const activity = await db.make.activity({ lessonId: lesson.id, type: "MULTIPLE_CHOICE" });
    const questions = [
      await db.make.question({ activityId: activity.id, sortOrder: 1 }),
      await db.make.question({ activityId: activity.id, sortOrder: 2 }),
      await db.make.question({ activityId: activity.id, sortOrder: 3 }),
    ];
    return { parent, child, api, category, lesson, activity, questions };
  }

  async function started(w: Awaited<ReturnType<typeof world>>) {
    const res = await w.api.post(base(w.child.id)).send({ activityId: w.activity.id });
    expect(res.status).toBe(201);
    return res.body as { id: string };
  }

  it("needs a login on both routes", async () => {
    const api = t.agent();
    expect((await api.post(base(MISSING)).send({ activityId: MISSING })).status).toBe(401);
    expect((await api.post(`${base(MISSING)}/${MISSING}/complete`).send({})).status).toBe(401);
  });

  describe("starting an attempt", () => {
    it("records an IN_PROGRESS attempt for the child with the activity's lesson and question count", async () => {
      const w = await world();
      const res = await w.api.post(base(w.child.id)).send({ activityId: w.activity.id });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        activityId: w.activity.id,
        lessonId: w.lesson.id,
        status: "IN_PROGRESS",
        totalQuestions: 3,
      });
      const row = await db.prisma.activityAttempt.findUniqueOrThrow({ where: { id: res.body.id } });
      expect(row).toMatchObject({ childId: w.child.id, status: "IN_PROGRESS", stars: 0 });
      expect(new Date(res.body.expiresAt).getTime()).toBeGreaterThan(Date.now());
    });

    it("refuses a missing, unpublished or too-advanced activity (all the same 404)", async () => {
      const w = await world({ ageGroup: "AGE_3" });
      const hiddenLesson = await db.make.lesson({ categoryId: w.category.id, isPublished: false });
      const hidden = await db.make.activity({ lessonId: hiddenLesson.id });
      const hardLesson = await db.make.lesson({ categoryId: w.category.id, minAgeGroup: "AGE_5" });
      const hard = await db.make.activity({ lessonId: hardLesson.id });
      const unpublishedActivity = await db.make.activity({
        lessonId: w.lesson.id,
        isPublished: false,
      });
      for (const id of [MISSING, hidden.id, hard.id, unpublishedActivity.id]) {
        const res = await w.api.post(base(w.child.id)).send({ activityId: id });
        expect(res.status).toBe(404);
        expect(res.body.code).toBe("NOT_FOUND");
      }
      expect(await db.prisma.activityAttempt.count()).toBe(0);
    });

    it("validates the body: a real activity id is needed, and nothing extra is allowed", async () => {
      const w = await world();
      expect((await w.api.post(base(w.child.id)).send({})).status).toBe(400);
      expect((await w.api.post(base(w.child.id)).send({ activityId: "nope" })).status).toBe(400);
      const extra = await w.api
        .post(base(w.child.id))
        .send({ activityId: w.activity.id, stars: 3, childId: MISSING });
      expect(extra.status).toBe(400);
    });

    it("another parent's child is a 404, and nothing is written", async () => {
      const w = await world();
      const other = await t.loginAs(await db.make.parent());
      expect((await other.post(base(w.child.id)).send({ activityId: w.activity.id })).status).toBe(
        404,
      );
      expect(
        (await w.api.post(base("not-a-uuid")).send({ activityId: w.activity.id })).status,
      ).toBe(404);
      expect(await db.prisma.activityAttempt.count()).toBe(0);
    });

    it("starting again abandons the earlier unfinished attempt at the same activity", async () => {
      const w = await world();
      const first = await started(w);
      const second = await started(w);
      expect(second.id).not.toBe(first.id);
      const rows = await db.prisma.activityAttempt.findMany({ orderBy: { startedAt: "asc" } });
      expect(rows.map((r) => r.status)).toEqual(["ABANDONED", "IN_PROGRESS"]);
    });

    it("abandons attempts older than a day (even at other activities)", async () => {
      const w = await world();
      const other = await db.make.activity({ lessonId: w.lesson.id });
      const old = await db.make.attempt({
        childId: w.child.id,
        activityId: other.id,
        startedAt: new Date(Date.now() - 25 * 3600 * 1000),
      });
      await started(w);
      expect(
        (await db.prisma.activityAttempt.findUniqueOrThrow({ where: { id: old.id } })).status,
      ).toBe("ABANDONED");
    });
  });

  describe("completing an attempt", () => {
    it("works out the stars on the server, stores the outcome, and returns it", async () => {
      const w = await world();
      const a = await started(w);
      const res = await w.api
        .post(`${base(w.child.id)}/${a.id}/complete`)
        .send({ hintsUsed: 0, retries: 0 });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: a.id,
        status: "COMPLETED",
        stars: 3,
        correctCount: 3,
        totalQuestions: 3,
        hintsUsed: 0,
        retries: 0,
      });
      const row = await db.prisma.activityAttempt.findUniqueOrThrow({ where: { id: a.id } });
      expect(row).toMatchObject({ status: "COMPLETED", stars: 3, correctCount: 3 });
      expect(row.completedAt).not.toBeNull();
    });

    it.each([
      // 3 questions: allowance is 1 wrong try for 3 stars, up to 3 for 2 stars
      [{ hintsUsed: 0, retries: 1 }, 3],
      [{ hintsUsed: 1, retries: 0 }, 2],
      [{ hintsUsed: 0, retries: 3 }, 2],
      [{ hintsUsed: 2, retries: 4 }, 1],
      [{ hintsUsed: 50, retries: 500 }, 1],
    ])("scores %j as %i stars", async (report, stars) => {
      const w = await world();
      const a = await started(w);
      const res = await w.api.post(`${base(w.child.id)}/${a.id}/complete`).send(report);
      expect(res.status).toBe(200);
      expect(res.body.stars).toBe(stars);
    });

    it("checks the per-question outcomes against the stored questions and keeps them", async () => {
      const w = await world();
      const a = await started(w);
      const [q1, q2] = w.questions;
      const res = await w.api.post(`${base(w.child.id)}/${a.id}/complete`).send({
        hintsUsed: 1,
        retries: 3,
        answers: [
          { questionId: q1!.id, misses: 2 },
          { questionId: q2!.id, misses: 1 },
        ],
      });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ stars: 2, correctCount: 1 });
      const row = await db.prisma.activityAttempt.findUniqueOrThrow({ where: { id: a.id } });
      expect(row.answers).toEqual([
        { q: q1!.id, m: 2 },
        { q: q2!.id, m: 1 },
      ]);
    });

    it("is idempotent: completing again returns the same result and changes nothing, even with different numbers", async () => {
      const w = await world();
      const a = await started(w);
      const first = await w.api
        .post(`${base(w.child.id)}/${a.id}/complete`)
        .send({ hintsUsed: 0, retries: 0 });
      const again = await w.api
        .post(`${base(w.child.id)}/${a.id}/complete`)
        .send({ hintsUsed: 9, retries: 99 });
      expect(again.status).toBe(200);
      expect(again.body).toEqual(first.body);
      const row = await db.prisma.activityAttempt.findUniqueOrThrow({ where: { id: a.id } });
      expect(row).toMatchObject({ stars: 3, hintsUsed: 0, retries: 0 });
    });

    it("two completions at the same moment give one result", async () => {
      const w = await world();
      const a = await started(w);
      const send = () =>
        w.api.post(`${base(w.child.id)}/${a.id}/complete`).send({ hintsUsed: 0, retries: 0 });
      const [x, y] = await Promise.all([send(), send()]);
      expect([x.status, y.status]).toEqual([200, 200]);
      expect(x.body).toEqual(y.body);
      expect(await db.prisma.activityAttempt.count({ where: { status: "COMPLETED" } })).toBe(1);
    });

    describe("tampering", () => {
      it("refuses stars (or any other extra field) from the client", async () => {
        const w = await world();
        const a = await started(w);
        for (const extra of [{ stars: 3 }, { status: "COMPLETED" }, { activityId: MISSING }]) {
          const res = await w.api
            .post(`${base(w.child.id)}/${a.id}/complete`)
            .send({ hintsUsed: 5, retries: 5, ...extra });
          expect(res.status).toBe(400);
        }
        expect(
          (await db.prisma.activityAttempt.findUniqueOrThrow({ where: { id: a.id } })).status,
        ).toBe("IN_PROGRESS");
      });

      it("refuses missing, negative, fractional and huge numbers", async () => {
        const w = await world();
        const a = await started(w);
        const url = `${base(w.child.id)}/${a.id}/complete`;
        for (const body of [
          {},
          { hintsUsed: 0 },
          { hintsUsed: -1, retries: 0 },
          { hintsUsed: 0, retries: 1.5 },
          { hintsUsed: 0, retries: 1_000_000 },
          { hintsUsed: "0", retries: 0 },
        ]) {
          expect((await w.api.post(url).send(body)).status).toBe(400);
        }
      });

      it("refuses answers for questions that are not in this activity, or repeated", async () => {
        const w = await world();
        const a = await started(w);
        const foreign = await db.make.question({ activityId: (await db.make.activity()).id });
        const url = `${base(w.child.id)}/${a.id}/complete`;
        const unknown = await w.api.post(url).send({
          hintsUsed: 0,
          retries: 1,
          answers: [{ questionId: foreign.id, misses: 1 }],
        });
        expect(unknown.status).toBe(400);
        expect(unknown.body.code).toBe("VALIDATION_FAILED");
        const repeated = await w.api.post(url).send({
          hintsUsed: 0,
          retries: 2,
          answers: [
            { questionId: w.questions[0]!.id, misses: 1 },
            { questionId: w.questions[0]!.id, misses: 1 },
          ],
        });
        expect(repeated.status).toBe(400);
        expect(
          (await db.prisma.activityAttempt.findUniqueOrThrow({ where: { id: a.id } })).status,
        ).toBe("IN_PROGRESS");
      });

      it("refuses wrong tries that do not add up to the answers", async () => {
        const w = await world();
        const a = await started(w);
        const res = await w.api.post(`${base(w.child.id)}/${a.id}/complete`).send({
          hintsUsed: 0,
          retries: 0,
          answers: [{ questionId: w.questions[0]!.id, misses: 4 }],
        });
        expect(res.status).toBe(400);
        expect(res.body.code).toBe("VALIDATION_FAILED");
      });

      it("another child's attempt cannot be completed, even by the same parent", async () => {
        const w = await world();
        const sibling = await db.make.child({ parentId: w.parent.id, nickname: "Sib" });
        const a = await started(w);
        const res = await w.api
          .post(`${base(sibling.id)}/${a.id}/complete`)
          .send({ hintsUsed: 0, retries: 0 });
        expect(res.status).toBe(404);
        expect(
          (await db.prisma.activityAttempt.findUniqueOrThrow({ where: { id: a.id } })).status,
        ).toBe("IN_PROGRESS");
      });

      it("another parent gets 404 for the child and for the attempt, and cannot change it", async () => {
        const w = await world();
        const a = await started(w);
        const other = await t.loginAs(await db.make.parent());
        const res = await other
          .post(`${base(w.child.id)}/${a.id}/complete`)
          .send({ hintsUsed: 0, retries: 0 });
        expect(res.status).toBe(404);
        expect(res.body.code).toBe("NOT_FOUND");
        expect(
          (await db.prisma.activityAttempt.findUniqueOrThrow({ where: { id: a.id } })).status,
        ).toBe("IN_PROGRESS");
      });

      it("a missing or malformed attempt id is a 404", async () => {
        const w = await world();
        for (const id of [MISSING, "not-a-uuid"]) {
          expect(
            (
              await w.api
                .post(`${base(w.child.id)}/${id}/complete`)
                .send({ hintsUsed: 0, retries: 0 })
            ).status,
          ).toBe(404);
        }
      });
    });

    describe("abandoned and expired attempts", () => {
      it("an abandoned attempt (a newer one was started) cannot be completed", async () => {
        const w = await world();
        const first = await started(w);
        await started(w);
        const res = await w.api
          .post(`${base(w.child.id)}/${first.id}/complete`)
          .send({ hintsUsed: 0, retries: 0 });
        expect(res.status).toBe(409);
        expect(res.body.code).toBe("CONFLICT");
      });

      it("an attempt older than a day expires and is marked abandoned", async () => {
        const w = await world();
        const old = await db.make.attempt({
          childId: w.child.id,
          activityId: w.activity.id,
          startedAt: new Date(Date.now() - 25 * 3600 * 1000),
        });
        const res = await w.api
          .post(`${base(w.child.id)}/${old.id}/complete`)
          .send({ hintsUsed: 0, retries: 0 });
        expect(res.status).toBe(409);
        expect(
          (await db.prisma.activityAttempt.findUniqueOrThrow({ where: { id: old.id } })).status,
        ).toBe("ABANDONED");
      });
    });
  });

  it("scores games by their units: a 6-piece puzzle allows 2 wrong tries for 3 stars", async () => {
    const w = await world();
    const puzzle = await db.make.activity({
      lessonId: w.lesson.id,
      type: "PUZZLE",
      config: { pieces: 6 },
    });
    await db.make.question({ activityId: puzzle.id, options: [] });
    const run = async (retries: number) => {
      const a = await w.api.post(base(w.child.id)).send({ activityId: puzzle.id });
      return (
        await w.api
          .post(`${base(w.child.id)}/${a.body.id}/complete`)
          .send({ hintsUsed: 0, retries })
      ).body.stars;
    };
    expect(await run(2)).toBe(3);
    expect(await run(3)).toBe(2);
  });
});

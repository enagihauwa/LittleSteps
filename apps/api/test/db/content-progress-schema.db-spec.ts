import { randomUUID } from "node:crypto";

import { Prisma, type PrismaClient } from "../../src/generated/prisma/client";
import { createTestPrisma } from "../helpers/test-database";

/** Everything created here carries this prefix so cleanup never touches other data. */
const PREFIX = "dbtest-content-";

const uid = (): string => randomUUID().slice(0, 8);

describe("content, progress and reward schema (real PostgreSQL)", () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = createTestPrisma();
  });

  afterAll(async () => {
    // Learner data first (cascades from the parent), then content bottom-up (RESTRICT order).
    await prisma.parent.deleteMany({ where: { email: { startsWith: PREFIX } } });
    await prisma.activity.deleteMany({
      where: { lesson: { category: { slug: { startsWith: PREFIX } } } },
    });
    await prisma.lesson.deleteMany({ where: { category: { slug: { startsWith: PREFIX } } } });
    await prisma.category.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.reward.deleteMany({ where: { code: { startsWith: PREFIX } } });
    await prisma.$disconnect();
  });

  // ---- builders -----------------------------------------------------------------------

  async function makeCategory() {
    return prisma.category.create({
      data: {
        slug: `${PREFIX}${uid()}`,
        title: "Test category",
        iconKey: "icon.test",
        colorToken: "alphabet",
        sortOrder: 0,
      },
    });
  }

  async function makeLesson(categoryId?: string, sortOrder = 0) {
    const id = categoryId ?? (await makeCategory()).id;
    return prisma.lesson.create({
      data: { categoryId: id, slug: `lesson-${uid()}`, title: "Test lesson", sortOrder },
    });
  }

  async function makeActivity(lessonId?: string, sortOrder = 0) {
    const id = lessonId ?? (await makeLesson()).id;
    return prisma.activity.create({
      data: { lessonId: id, type: "MULTIPLE_CHOICE", title: "Test activity", sortOrder },
    });
  }

  async function makeChild() {
    const parent = await prisma.parent.create({
      data: {
        email: `${PREFIX}${randomUUID()}@example.test`,
        passwordHash: "hash",
        displayName: "Test Parent",
      },
    });
    const child = await prisma.child.create({
      data: { parentId: parent.id, nickname: "Kid", ageGroup: "AGE_3", avatarKey: "fox" },
    });
    return { parent, child };
  }

  async function makeReward() {
    return prisma.reward.create({
      data: {
        code: `${PREFIX}${uid()}`,
        title: "Test badge",
        description: "For testing",
        type: "BADGE",
        iconKey: "badge.test",
        ruleType: "FIRST_LESSON",
        sortOrder: 0,
      },
    });
  }

  async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
    const error = await promise.then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    return (error as Prisma.PrismaClientKnownRequestError).code;
  }

  // ---- content tree -------------------------------------------------------------------

  describe("content hierarchy", () => {
    it("stores a full category > lesson > activity > question > option tree", async () => {
      const activity = await makeActivity();
      const question = await prisma.question.create({
        data: { activityId: activity.id, prompt: "Find the apple", sortOrder: 0 },
      });
      await prisma.answerOption.createMany({
        data: [
          { questionId: question.id, label: "Apple", isCorrect: true, sortOrder: 0 },
          { questionId: question.id, label: "Ball", sortOrder: 1 },
        ],
      });

      const tree = await prisma.activity.findUniqueOrThrow({
        where: { id: activity.id },
        include: { questions: { include: { options: { orderBy: { sortOrder: "asc" } } } } },
      });
      expect(tree.config).toEqual({});
      expect(tree.isPublished).toBe(true);
      expect(tree.questions[0]?.options.map((o) => o.isCorrect)).toEqual([true, false]);
    });

    it("keeps slugs and ordering unique within their parent", async () => {
      const category = await makeCategory();
      await expect(
        prisma.category.create({
          data: {
            slug: category.slug,
            title: "Dup",
            iconKey: "i",
            colorToken: "c",
            sortOrder: 1,
          },
        }),
      ).rejects.toMatchObject({ code: "P2002" });

      const lesson = await makeLesson(category.id, 0);
      // Same sortOrder in the same category, then same slug in the same category.
      expect(
        await codeOf(
          prisma.lesson.create({
            data: { categoryId: category.id, slug: "other", title: "x", sortOrder: 0 },
          }),
        ),
      ).toBe("P2002");
      expect(
        await codeOf(
          prisma.lesson.create({
            data: { categoryId: category.id, slug: lesson.slug, title: "x", sortOrder: 5 },
          }),
        ),
      ).toBe("P2002");
      // The same slug in a different category is fine.
      await expect(
        prisma.lesson.create({
          data: {
            categoryId: (await makeCategory()).id,
            slug: lesson.slug,
            title: "x",
            sortOrder: 0,
          },
        }),
      ).resolves.toBeDefined();
    });

    it("rejects malformed slugs and negative ordering", async () => {
      const base = { title: "x", iconKey: "i", colorToken: "c" };
      for (const slug of ["Upper", "has space", "-lead", "trail-", "a--b", ""]) {
        await expect(
          prisma.category.create({ data: { ...base, slug: `${PREFIX}${slug}`, sortOrder: 0 } }),
        ).rejects.toThrow(/slug_format_check|check constraint/i);
      }
      await expect(
        prisma.category.create({ data: { ...base, slug: `${PREFIX}${uid()}`, sortOrder: -1 } }),
      ).rejects.toThrow(/sortOrder_check|check constraint/i);
    });

    it("keeps question and option order unique", async () => {
      const activity = await makeActivity();
      const q = await prisma.question.create({ data: { activityId: activity.id, sortOrder: 0 } });
      expect(
        await codeOf(prisma.question.create({ data: { activityId: activity.id, sortOrder: 0 } })),
      ).toBe("P2002");

      await prisma.answerOption.create({ data: { questionId: q.id, sortOrder: 0 } });
      expect(
        await codeOf(prisma.answerOption.create({ data: { questionId: q.id, sortOrder: 0 } })),
      ).toBe("P2002");
    });
  });

  describe("content deletion", () => {
    it("deleting an activity removes its questions and options (content-internal cascade)", async () => {
      const activity = await makeActivity();
      const q = await prisma.question.create({ data: { activityId: activity.id, sortOrder: 0 } });
      await prisma.answerOption.create({ data: { questionId: q.id, sortOrder: 0 } });

      await prisma.activity.delete({ where: { id: activity.id } });
      expect(await prisma.question.count({ where: { id: q.id } })).toBe(0);
      expect(await prisma.answerOption.count({ where: { questionId: q.id } })).toBe(0);
    });

    it("refuses to delete a category that still has lessons, or a lesson that has activities", async () => {
      const activity = await makeActivity();
      const lesson = await prisma.lesson.findUniqueOrThrow({ where: { id: activity.lessonId } });

      expect(await codeOf(prisma.lesson.delete({ where: { id: lesson.id } }))).toBe("P2003");
      expect(await codeOf(prisma.category.delete({ where: { id: lesson.categoryId } }))).toBe(
        "P2003",
      );
    });

    it("refuses to delete content that learners have used, but lets it be retired", async () => {
      const activity = await makeActivity();
      const { child } = await makeChild();
      await prisma.activityAttempt.create({
        data: { childId: child.id, activityId: activity.id, lessonId: activity.lessonId },
      });
      await prisma.progress.create({ data: { childId: child.id, lessonId: activity.lessonId } });

      expect(await codeOf(prisma.activity.delete({ where: { id: activity.id } }))).toBe("P2003");
      expect(await codeOf(prisma.lesson.delete({ where: { id: activity.lessonId } }))).toBe(
        "P2003",
      );

      const retired = await prisma.activity.update({
        where: { id: activity.id },
        data: { isPublished: false },
      });
      expect(retired.isPublished).toBe(false);
    });
  });

  // ---- progress and attempts ----------------------------------------------------------

  describe("progress", () => {
    it("allows one row per child and lesson, and supports upsert", async () => {
      const { child } = await makeChild();
      const lesson = await makeLesson();
      const where = { childId_lessonId: { childId: child.id, lessonId: lesson.id } };

      await prisma.progress.create({ data: { childId: child.id, lessonId: lesson.id } });
      expect(
        await codeOf(prisma.progress.create({ data: { childId: child.id, lessonId: lesson.id } })),
      ).toBe("P2002");

      const upserted = await prisma.progress.upsert({
        where,
        create: { childId: child.id, lessonId: lesson.id },
        update: { status: "IN_PROGRESS", bestStars: 2 },
      });
      expect(upserted).toMatchObject({ status: "IN_PROGRESS", bestStars: 2 });
    });

    it("keeps stars within 0-3 and requires a timestamp on completed lessons", async () => {
      const { child } = await makeChild();
      for (const bestStars of [-1, 4]) {
        const lesson = await makeLesson();
        await expect(
          prisma.progress.create({ data: { childId: child.id, lessonId: lesson.id, bestStars } }),
        ).rejects.toThrow(/bestStars_range_check|check constraint/i);
      }
      const lesson = await makeLesson();
      await expect(
        prisma.progress.create({
          data: { childId: child.id, lessonId: lesson.id, status: "COMPLETED" },
        }),
      ).rejects.toThrow(/completed_has_timestamp_check|check constraint/i);
      await expect(
        prisma.progress.create({
          data: {
            childId: child.id,
            lessonId: lesson.id,
            status: "COMPLETED",
            bestStars: 3,
            completedAt: new Date(),
          },
        }),
      ).resolves.toBeDefined();
    });
  });

  describe("activity attempts", () => {
    it("records an attempt with its lesson and defaults", async () => {
      const { child } = await makeChild();
      const activity = await makeActivity();
      const attempt = await prisma.activityAttempt.create({
        data: { childId: child.id, activityId: activity.id, lessonId: activity.lessonId },
      });
      expect(attempt).toMatchObject({
        status: "IN_PROGRESS",
        stars: 0,
        correctCount: 0,
        hintsUsed: 0,
        retries: 0,
        completedAt: null,
      });
    });

    it("rejects an attempt whose lesson is not the activity's lesson (composite foreign key)", async () => {
      const { child } = await makeChild();
      const activity = await makeActivity();
      const otherLesson = await makeLesson();

      expect(
        await codeOf(
          prisma.activityAttempt.create({
            data: { childId: child.id, activityId: activity.id, lessonId: otherLesson.id },
          }),
        ),
      ).toBe("P2003");
    });

    it("keeps stars within 0-3 and counts consistent", async () => {
      const { child } = await makeChild();
      const activity = await makeActivity();
      const base = { childId: child.id, activityId: activity.id, lessonId: activity.lessonId };

      for (const stars of [-1, 4]) {
        await expect(prisma.activityAttempt.create({ data: { ...base, stars } })).rejects.toThrow(
          /stars_range_check|check constraint/i,
        );
      }
      for (const bad of [
        { retries: -1 },
        { hintsUsed: -1 },
        { totalQuestions: 3, correctCount: 4 },
      ]) {
        await expect(prisma.activityAttempt.create({ data: { ...base, ...bad } })).rejects.toThrow(
          /counts_check|check constraint/i,
        );
      }
      await expect(
        prisma.activityAttempt.create({ data: { ...base, totalQuestions: 3, correctCount: 3 } }),
      ).resolves.toBeDefined();
    });

    it("requires a completion time on completed attempts", async () => {
      const { child } = await makeChild();
      const activity = await makeActivity();
      const base = { childId: child.id, activityId: activity.id, lessonId: activity.lessonId };

      await expect(
        prisma.activityAttempt.create({ data: { ...base, status: "COMPLETED", stars: 3 } }),
      ).rejects.toThrow(/completed_has_timestamp_check|check constraint/i);
      await expect(
        prisma.activityAttempt.create({
          data: { ...base, status: "COMPLETED", stars: 3, completedAt: new Date() },
        }),
      ).resolves.toBeDefined();
    });
  });

  // ---- rewards ------------------------------------------------------------------------

  describe("rewards", () => {
    it("keeps reward codes unique and well-formed", async () => {
      const reward = await makeReward();
      expect(
        await codeOf(
          prisma.reward.create({
            data: {
              code: reward.code,
              title: "x",
              description: "x",
              type: "BADGE",
              iconKey: "i",
              ruleType: "FIRST_LESSON",
              sortOrder: 1,
            },
          }),
        ),
      ).toBe("P2002");
      await expect(
        prisma.reward.create({
          data: {
            code: "Bad Code",
            title: "x",
            description: "x",
            type: "BADGE",
            iconKey: "i",
            ruleType: "FIRST_LESSON",
            sortOrder: 1,
          },
        }),
      ).rejects.toThrow(/code_format_check|check constraint/i);
    });

    it("awards each reward to a child only once, even under concurrent requests", async () => {
      const { child } = await makeChild();
      const reward = await makeReward();

      const results = await Promise.allSettled(
        Array.from({ length: 6 }, () =>
          prisma.childReward.create({ data: { childId: child.id, rewardId: reward.id } }),
        ),
      );

      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      for (const r of results.filter((r) => r.status === "rejected")) {
        expect((r as PromiseRejectedResult).reason).toMatchObject({ code: "P2002" });
      }
      expect(await prisma.childReward.count({ where: { childId: child.id } })).toBe(1);
    });

    it("refuses to delete a reward that has been awarded", async () => {
      const { child } = await makeChild();
      const reward = await makeReward();
      await prisma.childReward.create({ data: { childId: child.id, rewardId: reward.id } });
      expect(await codeOf(prisma.reward.delete({ where: { id: reward.id } }))).toBe("P2003");
    });
  });

  // ---- erasure and isolation ----------------------------------------------------------

  describe("learner data erasure", () => {
    it("deleting a child removes their progress, attempts and rewards but not content or siblings", async () => {
      const { parent, child } = await makeChild();
      const sibling = await prisma.child.create({
        data: { parentId: parent.id, nickname: "Sib", ageGroup: "AGE_2", avatarKey: "bear" },
      });
      const activity = await makeActivity();
      const reward = await makeReward();

      for (const c of [child, sibling]) {
        await prisma.progress.create({ data: { childId: c.id, lessonId: activity.lessonId } });
        await prisma.activityAttempt.create({
          data: { childId: c.id, activityId: activity.id, lessonId: activity.lessonId },
        });
        await prisma.childReward.create({ data: { childId: c.id, rewardId: reward.id } });
      }

      await prisma.child.delete({ where: { id: child.id } });

      expect(await prisma.progress.count({ where: { childId: child.id } })).toBe(0);
      expect(await prisma.activityAttempt.count({ where: { childId: child.id } })).toBe(0);
      expect(await prisma.childReward.count({ where: { childId: child.id } })).toBe(0);
      // Sibling data and shared content are untouched.
      expect(await prisma.progress.count({ where: { childId: sibling.id } })).toBe(1);
      expect(await prisma.activityAttempt.count({ where: { childId: sibling.id } })).toBe(1);
      expect(await prisma.childReward.count({ where: { childId: sibling.id } })).toBe(1);
      expect(await prisma.activity.count({ where: { id: activity.id } })).toBe(1);
      expect(await prisma.reward.count({ where: { id: reward.id } })).toBe(1);
    });

    it("deleting a parent removes every child's learner data", async () => {
      const { parent, child } = await makeChild();
      const activity = await makeActivity();
      await prisma.activityAttempt.create({
        data: { childId: child.id, activityId: activity.id, lessonId: activity.lessonId },
      });
      await prisma.progress.create({ data: { childId: child.id, lessonId: activity.lessonId } });

      await prisma.parent.delete({ where: { id: parent.id } });

      expect(await prisma.activityAttempt.count({ where: { childId: child.id } })).toBe(0);
      expect(await prisma.progress.count({ where: { childId: child.id } })).toBe(0);
    });
  });

  // ---- indexes ------------------------------------------------------------------------

  describe("indexes", () => {
    it("has the indexes the queries rely on", async () => {
      const rows = await prisma.$queryRaw<{ indexname: string; indexdef: string }[]>`
        SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public'`;
      const defs = new Map(rows.map((r) => [r.indexname, r.indexdef]));

      for (const name of [
        "Category_slug_key",
        "Category_isPublished_sortOrder_idx",
        "Lesson_categoryId_slug_key",
        "Lesson_categoryId_sortOrder_key",
        "Activity_lessonId_sortOrder_key",
        "Progress_childId_lessonId_key",
        "Progress_childId_status_idx",
        "ActivityAttempt_childId_lessonId_idx",
        "ChildReward_childId_rewardId_key",
        "Reward_code_key",
      ]) {
        expect(defs.has(name)).toBe(true);
      }
      // History pagination reads newest first.
      expect(defs.get("ActivityAttempt_childId_startedAt_idx")).toContain(`"startedAt" DESC`);
    });
  });
});

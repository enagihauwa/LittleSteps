import * as argon2 from "argon2";

import type { Prisma, PrismaClient } from "../../src/generated/prisma/client";

/**
 * Test data factories. Each builder creates a valid row with unique, obviously fake values and
 * accepts overrides. Related rows the caller does not pass (for example a child's parent) are
 * created automatically, so a test only spells out what it cares about.
 *
 * Passwords: every factory parent has the same known password, `TEST_PASSWORD`, so a test can
 * log in as them (`createTestApp().loginAs(parent)`). The hash uses deliberately cheap Argon2id
 * settings and is computed once: TEST-ONLY, so hundreds of parents do not slow the suite down.
 * (A login with it upgrades the stored hash to the real settings, which tests may rely on.)
 */
export const TEST_PASSWORD = "test-only-correct-horse-battery";

let cheapHash: Promise<string> | undefined;
function testPasswordHash(): Promise<string> {
  cheapHash ??= argon2.hash(TEST_PASSWORD, {
    type: argon2.argon2id,
    memoryCost: 8,
    timeCost: 1,
    parallelism: 1,
  });
  return cheapHash;
}

let counter = 0;
const next = (): number => ++counter;

type Overrides<T> = Partial<T>;

export interface OptionSpec {
  label: string;
  isCorrect?: boolean;
  matchGroup?: string;
}

export function createFactories(prisma: PrismaClient) {
  const f = {
    async parent(overrides: Overrides<Prisma.ParentUncheckedCreateInput> = {}) {
      const n = next();
      return prisma.parent.create({
        data: {
          email: `parent-${n}@example.test`,
          passwordHash: await testPasswordHash(),
          displayName: `Parent ${n}`,
          ...overrides,
        },
      });
    },

    async child(overrides: Overrides<Prisma.ChildUncheckedCreateInput> = {}) {
      const n = next();
      const parentId = overrides.parentId ?? (await f.parent()).id;
      return prisma.child.create({
        data: {
          nickname: `Child ${n}`,
          ageGroup: "AGE_3",
          avatarKey: "fox",
          ...overrides,
          parentId,
        },
      });
    },

    async category(overrides: Overrides<Prisma.CategoryUncheckedCreateInput> = {}) {
      const n = next();
      return prisma.category.create({
        data: {
          slug: `category-${n}`,
          title: `Category ${n}`,
          iconKey: "icon.test",
          colorToken: "alphabet",
          sortOrder: n,
          ...overrides,
        },
      });
    },

    async lesson(overrides: Overrides<Prisma.LessonUncheckedCreateInput> = {}) {
      const n = next();
      const categoryId = overrides.categoryId ?? (await f.category()).id;
      return prisma.lesson.create({
        data: { slug: `lesson-${n}`, title: `Lesson ${n}`, sortOrder: n, ...overrides, categoryId },
      });
    },

    async activity(overrides: Overrides<Prisma.ActivityUncheckedCreateInput> = {}) {
      const n = next();
      const lessonId = overrides.lessonId ?? (await f.lesson()).id;
      return prisma.activity.create({
        data: {
          type: "MULTIPLE_CHOICE",
          title: `Activity ${n}`,
          sortOrder: n,
          ...overrides,
          lessonId,
        },
      });
    },

    /** A question with answer options. Pass `options` as labels; the first is correct by default. */
    async question(
      overrides: Overrides<Prisma.QuestionUncheckedCreateInput> & {
        options?: OptionSpec[];
      } = {},
    ) {
      const defaultOptions: OptionSpec[] = [{ label: "Right" }, { label: "Wrong" }];
      const { options = defaultOptions, ...rest } = overrides;
      const n = next();
      const activityId = rest.activityId ?? (await f.activity()).id;
      return prisma.question.create({
        data: {
          prompt: `Question ${n}`,
          sortOrder: n,
          ...rest,
          activityId,
          options: {
            create: options.map((option, index) => ({
              label: option.label,
              isCorrect: option.isCorrect ?? index === 0,
              matchGroup: option.matchGroup ?? null,
              sortOrder: index,
            })),
          },
        },
        include: { options: { orderBy: { sortOrder: "asc" } } },
      });
    },

    async reward(overrides: Overrides<Prisma.RewardUncheckedCreateInput> = {}) {
      const n = next();
      return prisma.reward.create({
        data: {
          code: `reward-${n}`,
          title: `Reward ${n}`,
          description: "A test reward",
          type: "BADGE",
          iconKey: "badge.test",
          ruleType: "FIRST_LESSON",
          sortOrder: n,
          ...overrides,
        },
      });
    },

    async progress(
      overrides: Overrides<Prisma.ProgressUncheckedCreateInput> & { childId: string },
    ) {
      const lessonId = overrides.lessonId ?? (await f.lesson()).id;
      return prisma.progress.create({ data: { ...overrides, lessonId } });
    },

    /** An attempt on an activity; the lesson is taken from the activity so the rows stay consistent. */
    async attempt(
      overrides: Overrides<Prisma.ActivityAttemptUncheckedCreateInput> & { childId: string },
    ) {
      const activity = overrides.activityId
        ? await prisma.activity.findUniqueOrThrow({ where: { id: overrides.activityId } })
        : await f.activity();
      return prisma.activityAttempt.create({
        data: { ...overrides, activityId: activity.id, lessonId: activity.lessonId },
      });
    },

    async childReward(data: { childId: string; rewardId: string; attemptId?: string }) {
      return prisma.childReward.create({ data });
    },
  };
  return f;
}

export type Factories = ReturnType<typeof createFactories>;

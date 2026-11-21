import { REWARD_RULES } from "@littlesteps/shared";

import { isEarned, type RewardFacts } from "./rules";

const facts = (over: Partial<RewardFacts> = {}): RewardFacts => ({
  completedLessons: 0,
  categories: {
    alphabet: { completed: 0, total: 3, tried: false },
    numbers: { completed: 0, total: 2, tried: false },
  },
  attempt: { stars: 3, hintsUsed: 0, retries: 0 },
  ...over,
});
const withCategories = (categories: RewardFacts["categories"]) => facts({ categories });

describe("reward rules (pure)", () => {
  it("FIRST_LESSON: earned by the first completed lesson, not before", () => {
    expect(isEarned("FIRST_LESSON", {}, facts({ completedLessons: 0 }))).toBe(false);
    expect(isEarned("FIRST_LESSON", {}, facts({ completedLessons: 1 }))).toBe(true);
    expect(isEarned("FIRST_LESSON", {}, facts({ completedLessons: 9 }))).toBe(true);
  });

  it("LESSONS_COMPLETED: earned at exactly the count, and not one lesson earlier", () => {
    expect(isEarned("LESSONS_COMPLETED", { count: 5 }, facts({ completedLessons: 4 }))).toBe(false);
    expect(isEarned("LESSONS_COMPLETED", { count: 5 }, facts({ completedLessons: 5 }))).toBe(true);
    expect(isEarned("LESSONS_COMPLETED", { count: 25 }, facts({ completedLessons: 24 }))).toBe(
      false,
    );
  });

  it("CATEGORY_COMPLETED: every lesson of that category the child can play is complete", () => {
    const params = { categorySlug: "alphabet" };
    expect(isEarned("CATEGORY_COMPLETED", params, facts())).toBe(false);
    expect(
      isEarned(
        "CATEGORY_COMPLETED",
        params,
        withCategories({ alphabet: { completed: 2, total: 3, tried: true } }),
      ),
    ).toBe(false);
    expect(
      isEarned(
        "CATEGORY_COMPLETED",
        params,
        withCategories({ alphabet: { completed: 3, total: 3, tried: true } }),
      ),
    ).toBe(true);
  });

  it("CATEGORY_COMPLETED: a category with no lessons for this child, or an unknown one, never counts", () => {
    expect(
      isEarned(
        "CATEGORY_COMPLETED",
        { categorySlug: "alphabet" },
        withCategories({ alphabet: { completed: 0, total: 0, tried: false } }),
      ),
    ).toBe(false);
    expect(isEarned("CATEGORY_COMPLETED", { categorySlug: "nowhere" }, facts())).toBe(false);
  });

  it("ALL_CATEGORIES_TRIED: every category with lessons has been played in, and empty ones are ignored", () => {
    const some = withCategories({
      alphabet: { completed: 0, total: 3, tried: true },
      numbers: { completed: 0, total: 2, tried: false },
    });
    expect(isEarned("ALL_CATEGORIES_TRIED", {}, some)).toBe(false);
    const all = withCategories({
      alphabet: { completed: 0, total: 3, tried: true },
      numbers: { completed: 0, total: 2, tried: true },
      animals: { completed: 0, total: 0, tried: false }, // nothing for this child: ignored
    });
    expect(isEarned("ALL_CATEGORIES_TRIED", {}, all)).toBe(true);
    expect(isEarned("ALL_CATEGORIES_TRIED", {}, withCategories({}))).toBe(false);
  });

  it("PERFECT_ACTIVITY: only a game with no wrong tries and no hints", () => {
    expect(
      isEarned("PERFECT_ACTIVITY", {}, facts({ attempt: { stars: 3, hintsUsed: 0, retries: 0 } })),
    ).toBe(true);
    expect(
      isEarned("PERFECT_ACTIVITY", {}, facts({ attempt: { stars: 3, hintsUsed: 0, retries: 1 } })),
    ).toBe(false);
    expect(
      isEarned("PERFECT_ACTIVITY", {}, facts({ attempt: { stars: 2, hintsUsed: 1, retries: 0 } })),
    ).toBe(false);
  });

  it("a reward with settings that do not fit its rule never earns anything", () => {
    expect(isEarned("LESSONS_COMPLETED", {}, facts({ completedLessons: 99 }))).toBe(false);
    expect(isEarned("LESSONS_COMPLETED", { count: -1 }, facts({ completedLessons: 99 }))).toBe(
      false,
    );
    expect(isEarned("CATEGORY_COMPLETED", { categorySlug: 5 }, facts())).toBe(false);
    expect(isEarned("FIRST_LESSON", { surprise: true }, facts({ completedLessons: 3 }))).toBe(
      false,
    );
  });

  it("has an evaluator for every rule type (an unknown one is a compile error)", () => {
    for (const rule of REWARD_RULES) {
      const params =
        rule === "LESSONS_COMPLETED"
          ? { count: 1 }
          : rule === "CATEGORY_COMPLETED"
            ? { categorySlug: "alphabet" }
            : {};
      expect(typeof isEarned(rule, params, facts())).toBe("boolean");
    }
  });

  it("is deterministic and never reads the clock", () => {
    const before = isEarned("LESSONS_COMPLETED", { count: 2 }, facts({ completedLessons: 2 }));
    const spy = jest.spyOn(Date, "now").mockReturnValue(0);
    const during = isEarned("LESSONS_COMPLETED", { count: 2 }, facts({ completedLessons: 2 }));
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    expect(during).toBe(before);
  });
});

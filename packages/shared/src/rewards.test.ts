import { describe, expect, it } from "vitest";

import { SEED_CONTENT } from "../../../prisma/seed-data";
import { SEED_REWARDS } from "../../../prisma/seed-data/rewards";
import { REWARD_RULES } from "./enums";
import { parseRewardParams, REWARD_RULE_PARAMS, validateRewards } from "./rewards";

const categorySlugs = SEED_CONTENT.categories.map((c) => c.slug);

describe("reward rule settings", () => {
  it("has settings for every rule the database knows", () => {
    expect(Object.keys(REWARD_RULE_PARAMS).sort()).toEqual([...REWARD_RULES].sort());
  });

  it("accepts the settings each rule needs and refuses anything else", () => {
    expect(parseRewardParams("FIRST_LESSON", {})).toEqual({});
    expect(parseRewardParams("LESSONS_COMPLETED", { count: 5 })).toEqual({ count: 5 });
    expect(parseRewardParams("CATEGORY_COMPLETED", { categorySlug: "alphabet" })).toEqual({
      categorySlug: "alphabet",
    });
    for (const bad of [{}, { count: 0 }, { count: 1.5 }, { count: "5" }, { count: 5, extra: 1 }]) {
      expect(() => parseRewardParams("LESSONS_COMPLETED", bad)).toThrow();
    }
    expect(() => parseRewardParams("CATEGORY_COMPLETED", { categorySlug: "Not Kebab" })).toThrow();
    expect(() => parseRewardParams("FIRST_LESSON", { count: 1 })).toThrow();
  });
});

describe("the seeded reward catalogue", () => {
  it("is valid, and every category it names exists", () => {
    expect(validateRewards(SEED_REWARDS, categorySlugs)).toEqual([]);
  });

  it("has about ten rewards covering every rule, with a badge for each category", () => {
    expect(SEED_REWARDS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(SEED_REWARDS.map((r) => r.ruleType))).toEqual(new Set(REWARD_RULES));
    const named = SEED_REWARDS.filter((r) => r.ruleType === "CATEGORY_COMPLETED").map(
      (r) => (r.ruleParams as { categorySlug: string }).categorySlug,
    );
    expect(named.sort()).toEqual([...categorySlugs].sort());
    expect(
      SEED_REWARDS.filter((r) => r.ruleType === "LESSONS_COMPLETED").map(
        (r) => (r.ruleParams as { count: number }).count,
      ),
    ).toEqual([5, 10, 25]);
  });

  it("has no time-based rules (no streaks or daily returns)", () => {
    for (const r of SEED_REWARDS) {
      expect(r.ruleType).not.toMatch(/DAY|STREAK|TIME|WEEK/);
      expect(JSON.stringify(r.ruleParams)).not.toMatch(/day|streak|week|hour|minute/i);
    }
  });

  it("catches what is wrong: duplicates, bad settings, unknown categories and harsh words", () => {
    const first = SEED_REWARDS[0]!;
    const problems = validateRewards(
      [
        first,
        { ...first, sortOrder: 99 }, // duplicate code
        { ...first, code: "x", sortOrder: 98, ruleType: "LESSONS_COMPLETED", ruleParams: {} },
        {
          ...first,
          code: "y",
          sortOrder: 97,
          ruleType: "CATEGORY_COMPLETED",
          ruleParams: { categorySlug: "nowhere" },
        },
        { ...first, code: "z", sortOrder: 96, title: "You did not fail" },
        { ...first, code: "w", sortOrder: first.sortOrder },
      ],
      categorySlugs,
    );
    expect(problems.some((p) => p.includes("duplicate code"))).toBe(true);
    expect(problems.some((p) => p.includes("do not fit LESSONS_COMPLETED"))).toBe(true);
    expect(problems.some((p) => p.includes('unknown category "nowhere"'))).toBe(true);
    expect(problems.some((p) => p.includes('uses the word "fail"'))).toBe(true);
    expect(problems.some((p) => p.includes("duplicate sortOrder"))).toBe(true);
    expect(validateRewards("not a list")).not.toEqual([]);
  });
});

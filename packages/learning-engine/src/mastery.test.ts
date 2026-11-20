import type { Attempt, LearnerState, SkillState } from "@littlesteps/shared";
import { describe, expect, it } from "vitest";

import {
  applyAttempt,
  classify,
  intervalHours,
  newSkillState,
  recentSuccess,
  skillOf,
  updateMastery,
} from "./mastery";
import { createRng, shuffle } from "./rng";
import { ENGINE_RULES, HOUR_MS, MINUTE_MS } from "./rules";

const NOW = Date.UTC(2026, 5, 1, 9, 0, 0);
const attempt = (over: Partial<Attempt> = {}): Attempt => ({
  skillKey: "letters.1",
  correct: true,
  misses: 0,
  hintsUsed: 0,
  optionCount: 4,
  ...over,
});
const skill = (over: Partial<SkillState> = {}): SkillState => ({
  ...newSkillState("letters.1"),
  ...over,
});

describe("classify", () => {
  it.each([
    [{}, "perfect"],
    [{ hintsUsed: 1 }, "ok"],
    [{ misses: 1 }, "ok"],
    [{ misses: 1, hintsUsed: 1 }, "ok"],
    [{ misses: 2 }, "struggled"],
    [{ misses: 3 }, "struggled"],
    [{ correct: false }, "struggled"],
    // With only two answers a wrong tap could be a lucky guess, so any miss counts as a struggle.
    [{ misses: 1, optionCount: 2 }, "struggled"],
    [{ optionCount: 2 }, "perfect"],
    [{ misses: -4, hintsUsed: -1 }, "perfect"], // nonsense numbers do not break it
  ] as [Partial<Attempt>, string][])("%j is %s", (over, expected) => {
    expect(classify(attempt(over))).toBe(expected);
  });
});

describe("updateMastery", () => {
  it("a perfect answer raises confidence and sets the next review by the new level", () => {
    const next = updateMastery(skill({ confidence: 1 }), attempt(), NOW);
    expect(next.confidence).toBe(2);
    expect(next.exposures).toBe(1);
    expect(next.lastPracticedAt).toBe(NOW);
    expect(next.nextDueAt).toBe(NOW + 72 * HOUR_MS);
    expect(next.consecutiveMisses).toBe(0);
  });

  it("an okay answer keeps the confidence and the same interval", () => {
    const next = updateMastery(skill({ confidence: 2 }), attempt({ hintsUsed: 1 }), NOW);
    expect(next.confidence).toBe(2);
    expect(next.nextDueAt).toBe(NOW + 72 * HOUR_MS);
  });

  it("a struggle lowers confidence and brings the item back in minutes", () => {
    const next = updateMastery(skill({ confidence: 3 }), attempt({ misses: 2 }), NOW);
    expect(next.confidence).toBe(2);
    expect(next.nextDueAt).toBe(NOW + 10 * MINUTE_MS);
    expect(next.consecutiveMisses).toBe(1);
    const again = updateMastery(next, attempt({ correct: false }), NOW + MINUTE_MS);
    expect(again.consecutiveMisses).toBe(2);
  });

  it("a good answer after struggles clears the run of misses", () => {
    const next = updateMastery(skill({ consecutiveMisses: 3 }), attempt(), NOW);
    expect(next.consecutiveMisses).toBe(0);
  });

  it("confidence stays between 0 and 4", () => {
    expect(updateMastery(skill({ confidence: 4 }), attempt(), NOW).confidence).toBe(4);
    expect(updateMastery(skill({ confidence: 0 }), attempt({ misses: 3 }), NOW).confidence).toBe(0);
  });

  describe("from the confirm level up, one perfect answer is not enough", () => {
    it("needs two perfect answers in a row to move up", () => {
      const first = updateMastery(skill({ confidence: 2 }), attempt(), NOW);
      expect(first.confidence).toBe(2); // luck cannot raise it alone
      const second = updateMastery(first, attempt(), NOW + HOUR_MS);
      expect(second.confidence).toBe(3);
    });

    it("an okay answer in between breaks the run", () => {
      const first = updateMastery(skill({ confidence: 2 }), attempt(), NOW);
      const middle = updateMastery(first, attempt({ misses: 1 }), NOW + HOUR_MS);
      expect(updateMastery(middle, attempt(), NOW + 2 * HOUR_MS).confidence).toBe(2);
    });

    it("below the confirm level a single perfect answer is enough", () => {
      expect(updateMastery(skill({ confidence: 1 }), attempt(), NOW).confidence).toBe(2);
    });

    it("can be switched off, by setting the level out of reach (used to prove the rule matters)", () => {
      const rules = { ...ENGINE_RULES, confirmFromConfidence: 99 };
      expect(updateMastery(skill({ confidence: 3 }), attempt(), NOW, rules).confidence).toBe(4);
    });
  });

  it("remembers only the last 3 variants and the last 3 outcomes", () => {
    let current = skill();
    for (let i = 0; i < 6; i++) {
      current = updateMastery(current, attempt({ variant: `v${i}` }), NOW + i);
    }
    expect(current.recentVariants).toEqual(["v3", "v4", "v5"]);
    expect(current.recent).toHaveLength(3);
    expect(current.recent.at(-1)).toEqual({ at: NOW + 5, success: true });
  });

  it("does not change what it is given", () => {
    const before = skill({ confidence: 1, recentVariants: ["a"] });
    const frozen = JSON.stringify(before);
    updateMastery(before, attempt({ variant: "b" }), NOW);
    expect(JSON.stringify(before)).toBe(frozen);
  });

  it("uses the time it is given and never reads a clock", () => {
    const a = updateMastery(skill(), attempt(), NOW);
    const b = updateMastery(skill(), attempt(), NOW);
    expect(a).toEqual(b);
  });
});

describe("intervals", () => {
  it("grow with confidence: 0, a day, 3 days, a week, 3 weeks", () => {
    expect([0, 1, 2, 3, 4].map((c) => intervalHours(c))).toEqual([0, 20, 72, 168, 504]);
  });

  it("never shrink as confidence rises, and stay in range for any input", () => {
    const hours = [0, 1, 2, 3, 4].map((c) => intervalHours(c));
    expect([...hours].sort((a, b) => a - b)).toEqual(hours);
    expect(intervalHours(-3)).toBe(0);
    expect(intervalHours(99)).toBe(504);
  });
});

describe("applyAttempt and skillOf", () => {
  it("updates one skill and leaves the others", () => {
    const state: LearnerState = {
      skills: { "letters.2": skill({ skillKey: "letters.2", confidence: 3 }) },
    };
    const next = applyAttempt(state, attempt(), NOW);
    expect(next.skills["letters.2"]).toBe(state.skills["letters.2"]);
    expect(next.skills["letters.1"]?.exposures).toBe(1);
    expect(state.skills["letters.1"]).toBeUndefined(); // the input is unchanged
  });

  it("copes with missing or partial data", () => {
    expect(skillOf(undefined, "x")).toEqual(newSkillState("x"));
    expect(skillOf(null, "x").confidence).toBe(0);
    const partial = { skills: { x: { skillKey: "x", confidence: 2 } } } as unknown as LearnerState;
    expect(skillOf(partial, "x")).toMatchObject({
      confidence: 2,
      exposures: 0,
      recent: [],
      recentVariants: [],
    });
    const broken = {
      skills: { x: { skillKey: "x", recent: "no", recentVariants: 7 } },
    } as unknown as LearnerState;
    expect(skillOf(broken, "x").recent).toEqual([]);
  });
});

describe("recentSuccess", () => {
  const withOutcomes = (outcomes: boolean[]): LearnerState => ({
    skills: {
      a: skill({ skillKey: "a", recent: outcomes.map((success, i) => ({ at: NOW + i, success })) }),
    },
  });

  it("is null when nothing has been practised", () => {
    expect(recentSuccess({ skills: {} })).toBeNull();
    expect(recentSuccess(undefined)).toBeNull();
  });

  it("is the share of recent first-try successes, across skills, newest first", () => {
    expect(recentSuccess(withOutcomes([true, true, false, false]))).toBe(0.5);
    const two: LearnerState = {
      skills: {
        a: skill({ skillKey: "a", recent: [{ at: 1, success: false }] }),
        b: skill({ skillKey: "b", recent: [{ at: 2, success: true }] }),
      },
    };
    expect(recentSuccess(two)).toBe(0.5);
  });

  it("only looks at the latest few", () => {
    const old = Array.from({ length: 3 }, () => false);
    const state: LearnerState = {
      skills: {
        a: skill({ skillKey: "a", recent: old.map((success, i) => ({ at: i, success })) }),
        b: skill({
          skillKey: "b",
          recent: [
            { at: 100, success: true },
            { at: 101, success: true },
            { at: 102, success: true },
          ],
        }),
      },
    };
    expect(recentSuccess(state, { ...ENGINE_RULES, paceWindow: 3 })).toBe(1);
  });
});

describe("the seeded random generator", () => {
  it("gives the same numbers for the same seed, and different ones for another", () => {
    const a = createRng(5);
    const b = createRng(5);
    const first = Array.from({ length: 5 }, () => a());
    expect(Array.from({ length: 5 }, () => b())).toEqual(first);
    expect(Array.from({ length: 5 }, () => createRng(6)())).not.toEqual(first);
  });

  it("stays within 0 up to (not including) 1", () => {
    const rng = createRng(1);
    for (let i = 0; i < 5000; i++) {
      const n = rng();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });

  it("shuffles into a permutation, deterministically, without changing the input", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const once = shuffle(items, createRng(3));
    expect([...once].sort((a, b) => a - b)).toEqual(items);
    expect(shuffle(items, createRng(3))).toEqual(once);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(shuffle([], createRng(1))).toEqual([]);
  });
});

import type {
  Catalogue,
  CatalogueItem,
  LearnerState,
  PlannedQuestion,
  SessionPlan,
  SkillState,
} from "@littlesteps/shared";
import { describe, expect, it } from "vitest";

import { checkPlan } from "./check";
import { newSkillState } from "./mastery";
import { adaptSession, eligibleItems, planSession } from "./plan";
import { createRng } from "./rng";
import { ENGINE_RULES, HOUR_MS } from "./rules";
import { LEARNERS, simulate } from "./simulation";
import { testCatalogue } from "./test-catalogue";

const NOW = Date.UTC(2026, 5, 1, 9, 0, 0);
const DAY = 24 * HOUR_MS;
const CATALOGUE = testCatalogue();
const OPTIONS = { now: NOW, age: "AGE_5" } as const;

const seen = (key: string, over: Partial<SkillState> = {}): SkillState => ({
  ...newSkillState(key),
  exposures: 3,
  confidence: 2,
  lastPracticedAt: NOW - 2 * DAY,
  nextDueAt: NOW - HOUR_MS, // due
  ...over,
});
const stateOf = (...skills: SkillState[]): LearnerState => ({
  skills: Object.fromEntries(skills.map((s) => [s.skillKey, s])),
});
const plan = (state: LearnerState | null, seed = 1, extra = {}, catalogue: Catalogue = CATALOGUE) =>
  planSession(state, catalogue, { ...OPTIONS, ...extra }, createRng(seed));
const keys = (p: SessionPlan) => p.questions.map((q) => q.skillKey);
const success = (n: number, total: number) =>
  Array.from({ length: total }, (_, i) => ({ at: NOW - i, success: i < n }));

describe("determinism", () => {
  it("the same state, catalogue, options and seed give the same plan", () => {
    const state = stateOf(seen("letters.1"), seen("numbers.2", { confidence: 3 }));
    for (let seed = 1; seed <= 20; seed++) {
      expect(plan(state, seed)).toEqual(plan(state, seed));
    }
  });

  it("different seeds give some different plans (the variety is real)", () => {
    const state = stateOf(seen("letters.1"), seen("numbers.2"));
    const plans = new Set(Array.from({ length: 12 }, (_, i) => JSON.stringify(plan(state, i + 1))));
    expect(plans.size).toBeGreaterThan(3);
  });

  it("does not change its inputs", () => {
    const state = stateOf(seen("letters.1"));
    const before = JSON.stringify([state, CATALOGUE]);
    plan(state, 4);
    expect(JSON.stringify([state, CATALOGUE])).toBe(before);
  });
});

describe("empty and partial data never throw", () => {
  it("no catalogue, no state, nothing at all", () => {
    expect(plan(null, 1, {}, [])).toEqual({ questions: [], newCount: 0, dueCount: 0 });
    expect(planSession(undefined, undefined, OPTIONS, createRng(1)).questions).toEqual([]);
    expect(planSession(null, null, OPTIONS, createRng(1)).questions).toEqual([]);
  });

  it("ignores invalid catalogue entries and repeated skill keys", () => {
    const junk = [
      null,
      undefined,
      { skillKey: "" },
      { skillKey: "x", activityTypes: [] },
      { ...(CATALOGUE[0] as CatalogueItem) },
      { ...(CATALOGUE[0] as CatalogueItem) },
      ...CATALOGUE,
    ] as unknown as Catalogue;
    expect(eligibleItems(junk, "AGE_5")).toHaveLength(CATALOGUE.length);
    expect(checkPlan(plan(null, 1, {}, junk), CATALOGUE)).toEqual([]);
  });

  it("copes with partial skill data and skills that are not in the catalogue", () => {
    const state = {
      skills: {
        "letters.1": { skillKey: "letters.1", exposures: 2 },
        "unknown.9": seen("unknown.9"),
        broken: null,
      },
    } as unknown as LearnerState;
    const result = plan(state, 3);
    expect(checkPlan(result, CATALOGUE)).toEqual([]);
    expect(keys(result)).not.toContain("unknown.9");
  });

  it("copes with odd lengths", () => {
    for (const length of [Number.NaN, -3, 0, 0.4, 1000, Infinity]) {
      const result = plan(null, 2, { length });
      expect(result.questions.length).toBeGreaterThan(0);
      expect(result.questions.length).toBeLessThanOrEqual(ENGINE_RULES.maxLength);
    }
  });

  it("a catalogue of one item gives one gentle question; of two gives two", () => {
    const one = plan(null, 1, {}, CATALOGUE.slice(0, 1));
    expect(one.questions).toHaveLength(1);
    expect(one.questions[0]).toMatchObject({
      optionCount: 1,
      distractors: [],
      role: "easy-finish",
    });
    const two = plan(null, 1, {}, CATALOGUE.slice(0, 2));
    expect(two.questions).toHaveLength(2);
    expect(new Set(keys(two)).size).toBe(2);
  });

  it("a catalogue where every item allows one activity type still plans (the run limit cannot hold)", () => {
    const single = CATALOGUE.map((i) => ({ ...i, activityTypes: ["MATCHING"] as const }));
    const result = plan(null, 1, {}, single);
    expect(result.questions.length).toBeGreaterThan(0);
    expect(new Set(keys(result)).size).toBe(result.questions.length);
  });
});

describe("age", () => {
  it("only uses items suited to the child's age, as questions and as wrong answers", () => {
    const young = plan(null, 1, { age: "AGE_2" });
    const used = new Set(young.questions.flatMap((q) => [q.skillKey, ...q.distractors]));
    expect([...used].some((k) => k.startsWith("animals."))).toBe(false);
    expect(eligibleItems(CATALOGUE, "AGE_2")).toHaveLength(18);
    expect(eligibleItems(CATALOGUE, "AGE_3")).toHaveLength(24);
  });
});

describe("a first session", () => {
  const first = plan(null, 5);

  it("opens with an easy win, closes with one, and introduces gentle new items", () => {
    expect(first.questions[0]?.role).toBe("easy-start");
    expect(first.questions.at(-1)?.role).toBe("easy-finish");
    expect(first.questions.at(-1)?.optionCount).toBe(2);
    expect(first.questions).toHaveLength(3);
    expect(first.newCount).toBe(3); // nothing is due and nothing is known, so three gentle new items
    expect(first.dueCount).toBe(0);
  });

  it("starts with the easiest items", () => {
    const byKey = new Map(CATALOGUE.map((i) => [i.skillKey, i]));
    for (const q of first.questions) expect(byKey.get(q.skillKey)?.difficulty).toBe(1);
  });

  it("passes every rule check", () => {
    expect(checkPlan(first, CATALOGUE)).toEqual([]);
  });
});

describe("what is chosen", () => {
  const catalogueKeys = CATALOGUE.map((i) => i.skillKey);

  it("items that are due come first, the least confident first; the others wait", () => {
    // Twelve items known, all due, at confidence 0, 1 or 2; plenty of capacity is not available.
    const due = catalogueKeys
      .slice(0, 12)
      .map((k, i) => seen(k, { confidence: (i % 3) as 0 | 1 | 2 }));
    const secure = catalogueKeys
      .slice(12, 16)
      .map((k) => seen(k, { confidence: 4, nextDueAt: NOW + 20 * DAY }));
    const result = plan(stateOf(...due, ...secure), 9, { length: 8 });
    const chosenReviews = result.questions
      .filter((q) => q.role === "review")
      .map((q) => q.skillKey);
    const unchosenDue = due.filter((d) => !keys(result).includes(d.skillKey));
    expect(chosenReviews.length).toBeGreaterThan(0);
    for (const key of chosenReviews) {
      const chosen = due.find((d) => d.skillKey === key) as SkillState;
      for (const left of unchosenDue)
        expect(chosen.confidence).toBeLessThanOrEqual(left.confidence);
    }
  });

  it("an item just struggled with comes before an item that is only unsure", () => {
    const unsure = catalogueKeys.slice(0, 10).map((k) => seen(k, { confidence: 0 }));
    const struggled = seen("letters.10", { confidence: 2, consecutiveMisses: 1 });
    const secure = catalogueKeys
      .slice(12, 16)
      .map((k) => seen(k, { confidence: 4, nextDueAt: NOW + 20 * DAY }));
    for (let seed = 1; seed <= 10; seed++) {
      expect(keys(plan(stateOf(...unsure, struggled, ...secure), seed))).toContain("letters.10");
    }
  });

  it("a child who knows everything is not drilled: only a short session, no padding to full length", () => {
    const everything = catalogueKeys.map((k) =>
      seen(k, { confidence: 4, nextDueAt: NOW + 15 * DAY, recent: success(3, 3) }),
    );
    const result = plan(stateOf(...everything), 2);
    expect(result.questions).toHaveLength(ENGINE_RULES.minLength);
    expect(result.dueCount).toBe(0);
    expect(checkPlan(result, CATALOGUE)).toEqual([]);
  });
});

describe("the pace of new items follows recent success", () => {
  const catalogueKeys = CATALOGUE.map((i) => i.skillKey);
  /** Twelve secure items that are not due, carrying the recent results, and twelve unseen. */
  const learner = (successes: number) =>
    stateOf(
      ...catalogueKeys.slice(0, 12).map((k, i) =>
        seen(k, {
          confidence: 4,
          nextDueAt: NOW + 15 * DAY,
          recent: i === 0 ? success(successes, 10) : [],
        }),
      ),
    );
  const newItems = (state: LearnerState, seed = 1) =>
    plan(state, seed).questions.filter((q) => q.role === "new").length;

  it.each([
    [10, 2],
    [8, 2],
    [6, 1],
    [5, 1],
    [4, 1], // low success, but nothing is due, so one new item so that a child is never stuck
    [0, 1],
  ])("%s of the last 10 first-try successes: %s new item(s) when nothing is due", (n, expected) => {
    for (let seed = 1; seed <= 5; seed++) expect(newItems(learner(n), seed)).toBe(expected);
  });

  it("with low success and items due, no new item is added", () => {
    const due = catalogueKeys
      .slice(0, 12)
      .map((k, i) => seen(k, { confidence: 1, recent: i === 0 ? success(2, 10) : [] }));
    const secure = catalogueKeys
      .slice(12, 16)
      .map((k) => seen(k, { confidence: 4, nextDueAt: NOW + 20 * DAY }));
    for (let seed = 1; seed <= 5; seed++) {
      expect(
        plan(stateOf(...due, ...secure), seed).questions.filter((q) => q.role === "new"),
      ).toHaveLength(0);
    }
  });

  it("never more than three new items in a session, and more than two only when nothing is due", () => {
    for (let seed = 1; seed <= 60; seed++) {
      for (const sessions of [0, 1, 2, 5, 12]) {
        const state =
          sessions === 0
            ? { skills: {} }
            : simulate({ catalogue: CATALOGUE, learner: LEARNERS.slow, sessions, seed }).state;
        const result = plan(state, seed, { now: NOW + 40 * DAY });
        expect(result.newCount).toBeLessThanOrEqual(3);
        if (result.newCount > 2) expect(result.dueCount).toBe(0);
      }
    }
  });
});

describe("difficulty adapts gently", () => {
  const catalogueKeys = CATALOGUE.map((i) => i.skillKey);
  const secure = (from: number, to: number) =>
    catalogueKeys.slice(from, to).map((k) => seen(k, { confidence: 4, nextDueAt: NOW + 20 * DAY }));

  const reviewOf = (target: SkillState, seed = 1): PlannedQuestion => {
    const result = plan(stateOf(target, ...secure(12, 18)), seed);
    return result.questions.find((q) => q.skillKey === target.skillKey) as PlannedQuestion;
  };

  it.each([
    [0, 2],
    [1, 2],
    [2, 3],
  ] as const)("a due item at confidence %s is asked with %s answers", (confidence, options) => {
    const question = reviewOf(seen("letters.1", { confidence }));
    expect(question.role).toBe("review");
    expect(question.optionCount).toBe(options);
    expect(question.distractors).toHaveLength(options - 1);
  });

  it("after two struggles in a row it goes back to 2 answers and gives more hints", () => {
    const question = reviewOf(seen("letters.1", { confidence: 2, consecutiveMisses: 2 }));
    expect(question.optionCount).toBe(2);
    expect(question.hints).toBe("extra");
  });

  it("after one struggle it gives more hints but keeps the level", () => {
    const question = reviewOf(seen("letters.1", { confidence: 2, consecutiveMisses: 1 }));
    expect(question.hints).toBe("extra");
    expect(question.optionCount).toBe(3);
  });

  it("normal hints when there has been no struggle", () => {
    expect(reviewOf(seen("letters.1", { confidence: 2 })).hints).toBe("normal");
  });

  it("a secure item can be asked with 4 answers", () => {
    const state = stateOf(
      ...catalogueKeys
        .slice(0, 10)
        .map((k) => seen(k, { confidence: 3, nextDueAt: NOW - HOUR_MS })),
      ...secure(12, 18),
    );
    const four = plan(state, 3).questions.filter((q) => q.role === "review" && q.optionCount === 4);
    expect(four.length).toBeGreaterThan(0);
  });
});

describe("wrong answers", () => {
  it("come from the same category when there are enough, never the answer itself, never repeated", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const state = simulate({
        catalogue: CATALOGUE,
        learner: LEARNERS.quick,
        sessions: 6,
        seed,
      }).state;
      for (const q of plan(state, seed).questions) {
        const category = q.skillKey.split(".")[0];
        const sameCategory = CATALOGUE.filter((i) => i.category === category).length - 1;
        if (sameCategory >= q.distractors.length) {
          for (const d of q.distractors) expect(d.split(".")[0]).toBe(category);
        }
        expect(q.distractors).not.toContain(q.skillKey);
        expect(new Set(q.distractors).size).toBe(q.distractors.length);
      }
    }
  });

  it("are near the item in difficulty, more than chance would give", () => {
    const byKey = new Map(CATALOGUE.map((i) => [i.skillKey, i]));
    let chosen = 0;
    let count = 0;
    for (let seed = 1; seed <= 80; seed++) {
      for (const q of plan(null, seed, { age: "AGE_5" }).questions) {
        for (const d of q.distractors) {
          chosen += Math.abs(
            (byKey.get(d)?.difficulty ?? 0) - (byKey.get(q.skillKey)?.difficulty ?? 0),
          );
          count++;
        }
      }
    }
    expect(chosen / count).toBeLessThan(0.9); // among letters alone the average gap would be about 0.9
  });

  it("the same exact question is not repeated when another can be made", () => {
    let repeats = 0;
    let total = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const first = plan(stateOf(seen("letters.1", { confidence: 3 })), seed).questions.find(
        (q) => q.skillKey === "letters.1",
      );
      if (!first) continue;
      const state = stateOf(
        seen("letters.1", { confidence: 3, recentVariants: [first.variant] }),
        ...CATALOGUE.slice(12, 18).map((i) =>
          seen(i.skillKey, { confidence: 4, nextDueAt: NOW + 20 * DAY }),
        ),
      );
      const again = plan(state, seed + 1000).questions.find((q) => q.skillKey === "letters.1");
      if (again && again.role === "review") {
        total++;
        if (again.variant === first.variant) repeats++;
      }
    }
    expect(total).toBeGreaterThan(5);
    expect(repeats).toBe(0);
  });
});

describe("every rule holds over many seeds and learners", () => {
  it("plans from learners at every stage pass the checker", () => {
    const problems: string[] = [];
    for (const [name, learner] of Object.entries(LEARNERS)) {
      for (let seed = 1; seed <= 25; seed++) {
        for (const sessions of [0, 1, 2, 4, 9, 20]) {
          const state =
            sessions === 0
              ? { skills: {} }
              : simulate({ catalogue: CATALOGUE, learner, sessions, seed }).state;
          for (const age of ["AGE_2", "AGE_3", "AGE_5"] as const) {
            const result = plan(state, seed * 7 + sessions, { now: NOW + 60 * DAY, age });
            const items = eligibleItems(CATALOGUE, age);
            for (const p of checkPlan(result, items))
              problems.push(`${name} seed ${seed} after ${sessions}: ${p}`);
            expect(result.questions.length).toBeLessThanOrEqual(ENGINE_RULES.maxLength);
          }
        }
      }
    }
    expect(problems).toEqual([]);
  }, 30_000);
});

describe("in-session adaptation", () => {
  const base = plan(null, 11, {}, CATALOGUE);
  const bigPlan = (): { p: SessionPlan; state: LearnerState } => {
    const state = simulate({
      catalogue: CATALOGUE,
      learner: LEARNERS.quick,
      sessions: 8,
      seed: 3,
    }).state;
    return { p: plan(state, 4, { now: NOW + 60 * DAY }), state };
  };
  const adapt = (p: SessionPlan, state: LearnerState, struggles: boolean[], seed = 1) =>
    adaptSession({
      plan: p,
      played: struggles.map((struggled, i) => ({
        skillKey: p.questions[i]?.skillKey as string,
        struggled,
      })),
      state,
      catalogue: CATALOGUE,
      options: { now: NOW + 60 * DAY, age: "AGE_5" },
      rng: createRng(seed),
    });

  it("changes nothing while things go well, and when nothing is left", () => {
    const { p, state } = bigPlan();
    expect(adapt(p, state, [false, false])).toEqual(p.questions.slice(2));
    expect(adapt(p, state, [false, true])).toEqual(p.questions.slice(2)); // one struggle is fine
    expect(
      adapt(
        p,
        state,
        p.questions.map(() => false),
      ),
    ).toEqual([]);
    expect(base.questions.length).toBeGreaterThan(0);
  });

  it("after two struggles in a row, the next question is an easy one with extra hints", () => {
    const { p, state } = bigPlan();
    expect(p.questions.length).toBeGreaterThanOrEqual(4);
    const rest = adapt(p, state, [false, true, true]);
    expect(rest[0]).toMatchObject({ optionCount: 2, hints: "extra" });
    expect(["easy-start", "easy-finish"]).toContain(rest[0]?.role);
    expect(keys({ ...p, questions: rest })).not.toContain(p.questions[0]?.skillKey);
    expect(new Set(rest.map((q) => q.skillKey)).size).toBe(rest.length);
  });

  it("after three struggles it ends the session with one easy question, not pushing on", () => {
    const { p, state } = bigPlan();
    const rest = adapt(
      p,
      state,
      [true, false, true, true].slice(0, Math.min(4, p.questions.length - 1)),
    );
    expect(rest).toHaveLength(1);
    expect(rest[0]).toMatchObject({ role: "easy-finish", optionCount: 2, hints: "extra" });
    const played = new Set(p.questions.slice(0, 4).map((q) => q.skillKey));
    expect(played.has(rest[0]?.skillKey as string)).toBe(false);
  });

  it("is repeatable with the same seed, and never throws on odd input", () => {
    const { p, state } = bigPlan();
    expect(adapt(p, state, [true, true, true], 5)).toEqual(adapt(p, state, [true, true, true], 5));
    expect(() =>
      adaptSession({
        plan: { questions: [], newCount: 0, dueCount: 0 },
        played: [],
        state: null,
        catalogue: null,
        options: OPTIONS,
        rng: createRng(1),
      }),
    ).not.toThrow();
  });
});

describe("the plan checker catches broken plans (so a passing check means something)", () => {
  const good = plan(null, 2);
  const q = (over: Partial<PlannedQuestion>, i = 1): PlannedQuestion => ({
    ...(good.questions[i] as PlannedQuestion),
    ...over,
  });
  const withQuestions = (questions: PlannedQuestion[]): SessionPlan => ({ ...good, questions });
  const problemsOf = (questions: PlannedQuestion[]) =>
    checkPlan(withQuestions(questions), CATALOGUE).join(" | ");

  it("accepts a good plan", () => {
    expect(checkPlan(good, CATALOGUE)).toEqual([]);
  });

  it("flags the same item twice in a row", () => {
    const a = good.questions[0] as PlannedQuestion;
    expect(problemsOf([a, { ...a }, good.questions.at(-1) as PlannedQuestion])).toMatch(
      /twice in a row/,
    );
  });

  it("flags more than two of one activity type in a row", () => {
    const same = (good.questions.length >= 3 ? good.questions : []).map((x) => ({
      ...x,
      activityType: "MATCHING" as const,
    }));
    const four = [0, 1, 2, 3].map((i) =>
      q({
        activityType: "MATCHING",
        skillKey: `letters.${i + 1}`,
        distractors: [`letters.${i + 5}`],
        optionCount: 2,
      }),
    );
    four[3] = { ...(four[3] as PlannedQuestion), role: "easy-finish" };
    expect(same.length).toBeGreaterThanOrEqual(0);
    expect(problemsOf(four)).toMatch(/in a row/);
  });

  it("flags a session that does not end on an easy question", () => {
    expect(
      problemsOf([
        q({ role: "review" }, 0),
        q({ role: "review", optionCount: 3, distractors: ["letters.2", "letters.3"] }),
      ]),
    ).toMatch(/does not end on an easy/);
    expect(
      problemsOf([
        q({
          role: "easy-finish",
          optionCount: 4,
          distractors: ["letters.2", "letters.3", "letters.4"],
        }),
      ]),
    ).toMatch(/not easy/);
  });

  it("flags bad wrong answers and unknown skills", () => {
    const last = good.questions.at(-1) as PlannedQuestion;
    expect(problemsOf([{ ...last, distractors: [last.skillKey] }])).toMatch(
      /also one of the wrong answers/,
    );
    expect(problemsOf([{ ...last, optionCount: 3 }])).toMatch(/options but/);
    expect(problemsOf([{ ...last, skillKey: "nope.1" }])).toMatch(/unknown skill/);
    expect(problemsOf([{ ...last, distractors: ["nope.2"] }])).toMatch(/unknown wrong answer/);
  });

  it("flags too long a session and a repeated item", () => {
    const many = Array.from({ length: 13 }, (_, i) => q({ skillKey: `letters.${(i % 2) + 1}` }));
    expect(problemsOf(many)).toMatch(/more than 12/);
    expect(problemsOf(many)).toMatch(/appears twice/);
  });
});

describe("mutation-style checks: each rule does real work", () => {
  /** Items that each allow only the same two types, so a run of three is easy to fall into. */
  const twoTypes = CATALOGUE.map((i) => ({
    ...i,
    activityTypes: ["MATCHING", "MULTIPLE_CHOICE"] as const,
  }));

  it("with the type-run limit switched off, plans break the rule that holds by default", () => {
    let brokenRelaxed = 0;
    let brokenDefault = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const relaxed = plan(null, seed, { rules: { maxSameTypeRun: 99 } }, twoTypes);
      const strict = plan(null, seed, {}, twoTypes);
      if (checkPlan(relaxed, twoTypes).length > 0) brokenRelaxed++;
      if (checkPlan(strict, twoTypes).length > 0) brokenDefault++;
    }
    expect(brokenDefault).toBe(0);
    expect(brokenRelaxed).toBeGreaterThan(0);
  });

  it("with the new-item pace forced high, a struggling learner is given new items the real engine withholds", () => {
    const keysOf = CATALOGUE.map((i) => i.skillKey);
    const struggling = stateOf(
      ...keysOf
        .slice(0, 12)
        .map((k, i) => seen(k, { confidence: 1, recent: i === 0 ? success(1, 10) : [] })),
    );
    const real = plan(struggling, 3).newCount;
    const forced = plan(struggling, 3, { rules: { newWhenLow: 2 } }).newCount;
    expect(real).toBe(0); // not even as an "easy win": a struggling child is given known items
    expect(forced).toBeGreaterThan(real);
  });
});

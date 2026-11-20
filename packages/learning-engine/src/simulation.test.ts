import { describe, expect, it } from "vitest";

import { ENGINE_RULES, type EngineRules } from "./rules";
import { LEARNERS, simulate, type SimulationResult } from "./simulation";
import { testCatalogue } from "./test-catalogue";

const CATALOGUE = testCatalogue();
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const SESSIONS = 40;

type Name = keyof typeof LEARNERS;
const run = (name: Name, rules?: Partial<EngineRules>): SimulationResult[] =>
  SEEDS.map((seed) =>
    simulate({ catalogue: CATALOGUE, learner: LEARNERS[name], sessions: SESSIONS, seed, rules }),
  );

const mean = (xs: (number | null | undefined)[]) => {
  const values = xs.filter((x): x is number => typeof x === "number");
  return values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);
};
const inclusion = (runs: SimulationResult[], levels: number[]) =>
  mean(runs.map((r) => mean(levels.map((l) => r.inclusionByConfidence[l]))));
const share = (runs: SimulationResult[]) => mean(runs.map((r) => r.shareSecure));
const earlyShare = (runs: SimulationResult[]) =>
  mean(runs.map((r) => r.logs.filter((l) => l.endedEarly).length / SESSIONS));
const coverage = (runs: SimulationResult[]) =>
  mean(runs.map((r) => r.coverageDay ?? SESSIONS + 10));

const results = {
  quick: run("quick"),
  slow: run("slow"),
  forgetful: run("forgetful"),
  guesser: run("guesser"),
};
const names = Object.keys(results) as Name[];

describe.each(names)("simulated %s learner", (name) => {
  const runs = results[name];

  it("never sees the same item twice in a row, and every plan passes the rule checker", () => {
    for (const r of runs) {
      expect(r.immediateRepeats).toBe(0);
      expect(r.planProblems).toEqual([]);
    }
  });

  it("has bounded sessions: at least 3 questions, at most 8, never past the hard limit", () => {
    for (const r of runs) {
      for (const log of r.logs) {
        expect(log.length).toBeGreaterThanOrEqual(3);
        expect(log.length).toBeLessThanOrEqual(ENGINE_RULES.sessionLength);
        expect(log.length).toBeLessThanOrEqual(ENGINE_RULES.maxLength);
      }
    }
  });

  it("introduces new items at the documented pace: at most 3 in the first session, then about 1 or 2", () => {
    for (const r of runs) {
      expect(r.logs[0]?.newCount).toBe(3);
      for (const log of r.logs.slice(1)) expect(log.newCount).toBeLessThanOrEqual(3);
    }
    const later = mean(runs.flatMap((r) => r.logs.slice(1, 10).map((l) => l.newCount)));
    expect(later).toBeGreaterThan(0.5);
    expect(later).toBeLessThanOrEqual(2);
  });

  it("brings an item back sooner after a struggle than after a perfect answer", () => {
    expect(mean(runs.map((r) => r.gapAfterStruggle))).toBeLessThan(
      mean(runs.map((r) => r.gapAfterPerfect)),
    );
  });
});

describe("coverage: every item is practised", () => {
  it("a quick, a slow and a forgetful learner each meet all 24 items within the 40 sessions", () => {
    for (const name of ["quick", "slow", "forgetful"] as const) {
      for (const r of results[name]) expect(r.coverageDay).not.toBeNull();
    }
    expect(coverage(results.quick)).toBeLessThanOrEqual(20);
    expect(coverage(results.slow)).toBeLessThanOrEqual(26);
    expect(coverage(results.forgetful)).toBeLessThanOrEqual(34);
  });

  it("even a guesser, who is held back, meets most of them (all but a few in 40 sessions)", () => {
    const met = results.guesser.map((r) => Object.keys(r.state.skills).length);
    expect(Math.min(...met)).toBeGreaterThanOrEqual(16);
    expect(mean(met)).toBeGreaterThanOrEqual(20);
  });

  it("learners who pick things up faster meet everything sooner", () => {
    expect(coverage(results.quick)).toBeLessThan(coverage(results.slow));
    expect(coverage(results.slow)).toBeLessThan(coverage(results.guesser));
  });
});

describe("convergence", () => {
  it("items a learner knows fade: those at low confidence are in nearly every session, secure ones in far fewer", () => {
    for (const name of ["quick", "slow"] as const) {
      const low = inclusion(results[name], [0, 1]);
      const high = inclusion(results[name], [3, 4]);
      expect(low).toBeGreaterThan(0.8);
      expect(high).toBeLessThan(0.4);
      expect(low).toBeGreaterThan(2.5 * high);
    }
  });

  it("a quick learner ends with almost everything secure, a slow one most things", () => {
    expect(share(results.quick)).toBeGreaterThanOrEqual(0.9);
    expect(share(results.slow)).toBeGreaterThanOrEqual(0.6);
  });

  it("a forgetful learner's items keep coming back: far fewer end secure", () => {
    expect(share(results.forgetful)).toBeLessThan(0.5);
    expect(share(results.forgetful)).toBeLessThan(share(results.quick) - 0.4);
  });

  it("guessing does not look like knowing: a random guesser ends with few secure items", () => {
    expect(share(results.guesser)).toBeLessThanOrEqual(0.25);
    expect(mean(results.guesser.map((r) => r.meanConfidence))).toBeLessThanOrEqual(2);
  });

  it("missed items come back about a day later, perfect ones several days later", () => {
    for (const name of ["quick", "slow", "forgetful"] as const) {
      const struggle = mean(results[name].map((r) => r.gapAfterStruggle));
      const perfect = mean(results[name].map((r) => r.gapAfterPerfect));
      expect(struggle).toBeLessThan(1.6);
      expect(struggle).toBeLessThan(0.75 * perfect);
    }
  });

  it("once things are learned, sessions get shorter and still use many different items (no drilling the same few)", () => {
    for (const r of results.quick) {
      const late = r.logs.slice(30);
      expect(mean(late.map((l) => l.length))).toBeLessThanOrEqual(6);
      const distinct = new Set(late.flatMap((l) => l.asked));
      expect(distinct.size).toBeGreaterThanOrEqual(12);
    }
  });
});

describe("gentleness", () => {
  it("a child who keeps struggling has more sessions ended early, on an easy question, than one who does not", () => {
    expect(earlyShare(results.guesser)).toBeGreaterThan(0.3);
    expect(earlyShare(results.quick)).toBeLessThan(0.1);
    expect(earlyShare(results.guesser)).toBeGreaterThan(earlyShare(results.slow));
  });
});

describe("mutation-style negative checks: switching a rule off makes things measurably worse", () => {
  it("without the two-in-a-row confirmation, a guesser's items reach confidence 2 or more more often", () => {
    // The other rules already hold a guesser down, so this rule's effect is real but modest:
    // compared over 20 seeds it adds about 7 points at confidence 2 or more.
    const seeds = Array.from({ length: 20 }, (_, i) => i + 1);
    const atLeastTwo = (rules?: Partial<EngineRules>) =>
      mean(
        seeds.map((seed) => {
          const r = simulate({
            catalogue: CATALOGUE,
            learner: LEARNERS.guesser,
            sessions: SESSIONS,
            seed,
            rules,
          });
          return (
            Object.values(r.state.skills).filter((sk) => sk.confidence >= 2).length /
            CATALOGUE.length
          );
        }),
      );
    expect(atLeastTwo({ confirmFromConfidence: 99 })).toBeGreaterThan(atLeastTwo() + 0.04);
  });

  it("without spacing (everything due at once), nothing waits: every late session is full length and secure items stay in", () => {
    const lateLength = (runs: SimulationResult[]) =>
      mean(runs.flatMap((r) => r.logs.slice(30).map((l) => l.length)));
    const mutated = run("quick", { intervalHours: [0, 0, 0, 0, 0] });
    expect(lateLength(mutated)).toBeGreaterThanOrEqual(7.5);
    expect(lateLength(results.quick)).toBeLessThanOrEqual(5.5);
    expect(inclusion(mutated, [3, 4])).toBeGreaterThan(inclusion(results.quick, [3, 4]) + 0.1);
  });

  it("without a slower pace for a struggling learner, new items pour in and the guesser meets everything much sooner", () => {
    const mutated = run("guesser", { newWhenMiddling: 3, newWhenLow: 3, newWhenHigh: 3 });
    expect(coverage(mutated)).toBeLessThan(coverage(results.guesser) - 8);
  });

  it("without the gentle early finish, a struggling learner is pushed through every session", () => {
    const mutated = run("guesser", { finishEarlyAfterMisses: 99, easyAfterMisses: 99 });
    expect(earlyShare(mutated)).toBe(0);
    expect(earlyShare(results.guesser)).toBeGreaterThan(0.3);
  });

  it("without a minimum length rule, a learner who knows everything is padded with drilling", () => {
    const mutated = run("quick", { minLength: 8 });
    const lateLength = (runs: SimulationResult[]) =>
      mean(runs.flatMap((r) => r.logs.slice(30).map((l) => l.length)));
    expect(lateLength(mutated)).toBeGreaterThan(lateLength(results.quick) + 1.5);
  });
});

import type {
  AgeGroup,
  Catalogue,
  LearnerState,
  PlannedQuestion,
  SessionPlan,
} from "@littlesteps/shared";

import { checkPlan } from "./check";
import { applyAttempt, classify, skillOf } from "./mastery";
import { adaptSession, planSession, type SessionResult } from "./plan";
import { createRng } from "./rng";
import { ENGINE_RULES, type EngineRules, HOUR_MS } from "./rules";

/**
 * A simulated learner, for tuning and testing the engine. `learnRate` is how much of what is not
 * yet known is picked up from each practice; `forgetPerDay` is how fast knowledge fades between
 * days; a `guesser` knows nothing and taps at random. These are test tools, not claims about
 * real children.
 */
export interface LearnerModel {
  learnRate: number;
  forgetPerDay: number;
  guesser?: boolean;
}

export const LEARNERS = {
  quick: { learnRate: 0.55, forgetPerDay: 0.02 },
  slow: { learnRate: 0.18, forgetPerDay: 0.02 },
  forgetful: { learnRate: 0.4, forgetPerDay: 0.35 },
  guesser: { learnRate: 0, forgetPerDay: 0, guesser: true },
} satisfies Record<string, LearnerModel>;

export interface SessionLog {
  day: number;
  length: number;
  newCount: number;
  struggles: number;
  firstTry: number;
  endedEarly: boolean;
  /** Skill keys in the order they were asked. */
  asked: string[];
}

export interface SimulationResult {
  logs: SessionLog[];
  state: LearnerState;
  /** Times the same item was asked twice in a row. */
  immediateRepeats: number;
  /** First day on which every item had been practised, or null. */
  coverageDay: number | null;
  /** Average days until an item came back, after a perfect answer and after a struggle. */
  gapAfterPerfect: number | null;
  gapAfterStruggle: number | null;
  /** How often an item was included in a session, by its confidence going in. */
  inclusionByConfidence: Record<number, number>;
  /** Everything checkPlan found wrong with any session plan (an empty list is good). */
  planProblems: string[];
  meanConfidence: number;
  shareSecure: number;
}

const DAY = 24 * HOUR_MS;

/** Plays `sessions` sessions, one per `daysBetween` days, with a simulated learner. */
export function simulate(options: {
  catalogue: Catalogue;
  learner: LearnerModel;
  sessions: number;
  seed: number;
  age?: AgeGroup;
  daysBetween?: number;
  start?: number;
  /** Replaces some rules, to show what a rule is worth. */
  rules?: Partial<EngineRules>;
}): SimulationResult {
  const { catalogue, learner, sessions, seed, rules } = options;
  const planProblems: string[] = [];
  const age = options.age ?? "AGE_5";
  const step = options.daysBetween ?? 1;
  const start = options.start ?? Date.UTC(2026, 0, 1);
  const planRng = createRng(seed);
  const childRng = createRng(seed ^ 0x9e3779b9);

  let state: LearnerState = { skills: {} };
  const knowledge = new Map<string, number>();
  const lastSeen = new Map<string, number>();
  const logs: SessionLog[] = [];
  const gaps: { after: "perfect" | "struggled"; days: number }[] = [];
  const lastKind = new Map<string, "perfect" | "struggled" | "ok">();
  const offered: Record<number, { included: number; chances: number }> = {};
  const practised = new Set<string>();
  let immediateRepeats = 0;
  let coverageDay: number | null = null;

  for (let s = 0; s < sessions; s++) {
    const now = start + s * step * DAY;
    // Forgetting between sessions.
    for (const [key, k] of knowledge) {
      const days = (now - (lastSeen.get(key) ?? now)) / DAY;
      knowledge.set(key, k * Math.exp(-learner.forgetPerDay * days));
    }

    // Count, for each item practised before, whether it was chosen at its confidence.
    const plan = planSession(state, catalogue, { now, age, rules }, planRng);
    for (const problem of checkPlan(plan, catalogue, rules))
      planProblems.push(`day ${s + 1}: ${problem}`);
    const included = new Set(plan.questions.map((q) => q.skillKey));
    for (const key of Object.keys(state.skills)) {
      const c = skillOf(state, key).confidence;
      const slot = (offered[c] ??= { included: 0, chances: 0 });
      slot.chances++;
      if (included.has(key)) slot.included++;
    }

    let current: SessionPlan = plan;
    const played: SessionResult[] = [];
    const asked: string[] = [];
    let struggles = 0;
    let firstTry = 0;
    const plannedLength = plan.questions.length;

    while (played.length < current.questions.length) {
      const question = current.questions[played.length] as PlannedQuestion;
      const k = knowledge.get(question.skillKey) ?? 0;
      let misses = 0;
      for (let t = 0; t < question.optionCount - 1; t++) {
        const left = question.optionCount - t;
        const guess = 1 / left;
        const p = learner.guesser ? guess : guess + (1 - guess) * k;
        if (childRng() < p) break;
        misses++;
      }
      const attempt = {
        skillKey: question.skillKey,
        correct: true,
        misses,
        hintsUsed: misses > 0 && question.hints === "extra" ? 1 : 0,
        optionCount: question.optionCount,
        variant: question.variant,
      };
      const kind = classify(attempt);
      const previous = lastSeen.get(question.skillKey);
      if (previous !== undefined) {
        const before = lastKind.get(question.skillKey);
        if (before === "perfect" || before === "struggled") {
          gaps.push({ after: before, days: (now - previous) / DAY });
        }
      }
      lastKind.set(question.skillKey, kind);
      if (asked[asked.length - 1] === question.skillKey) immediateRepeats++;
      asked.push(question.skillKey);
      state = applyAttempt(state, attempt, now, rules && { ...ENGINE_RULES, ...rules });
      knowledge.set(question.skillKey, k + learner.learnRate * (1 - k));
      lastSeen.set(question.skillKey, now);
      practised.add(question.skillKey);
      if (kind === "perfect") firstTry++;
      if (kind === "struggled") struggles++;
      played.push({ skillKey: question.skillKey, struggled: kind === "struggled" });

      const remaining = adaptSession({
        plan: current,
        played,
        state,
        catalogue,
        options: { now, age, rules },
        rng: planRng,
      });
      current = {
        ...current,
        questions: [...current.questions.slice(0, played.length), ...remaining],
      };
    }
    const endedEarly = played.length < plannedLength;
    if (coverageDay === null && practised.size >= new Set(catalogue.map((i) => i.skillKey)).size) {
      coverageDay = s + 1;
    }
    logs.push({
      day: s + 1,
      length: asked.length,
      newCount: plan.newCount,
      struggles,
      firstTry,
      endedEarly,
      asked,
    });
  }

  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const confidences = Object.values(state.skills).map((sk) => sk.confidence);
  const inclusionByConfidence: Record<number, number> = {};
  for (const [c, v] of Object.entries(offered)) {
    inclusionByConfidence[Number(c)] = v.included / v.chances;
  }
  return {
    logs,
    state,
    immediateRepeats,
    coverageDay,
    gapAfterPerfect: mean(gaps.filter((g) => g.after === "perfect").map((g) => g.days)),
    gapAfterStruggle: mean(gaps.filter((g) => g.after === "struggled").map((g) => g.days)),
    inclusionByConfidence,
    planProblems,
    meanConfidence: mean(confidences) ?? 0,
    shareSecure: confidences.length
      ? confidences.filter((c) => c >= 3).length / confidences.length
      : 0,
  };
}

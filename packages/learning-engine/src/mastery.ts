import type { Attempt, LearnerState, Outcome, SkillState } from "@littlesteps/shared";

import { ENGINE_RULES, type EngineRules, HOUR_MS, MINUTE_MS } from "./rules";

/** A skill nobody has practised yet. */
export function newSkillState(skillKey: string): SkillState {
  return {
    skillKey,
    confidence: 0,
    exposures: 0,
    lastPracticedAt: null,
    nextDueAt: null,
    consecutiveMisses: 0,
    recentVariants: [],
    recent: [],
  };
}

/** The state for a skill, or a fresh one when the learner has none yet (or the data is partial). */
export function skillOf(state: LearnerState | undefined | null, skillKey: string): SkillState {
  const found = state?.skills?.[skillKey];
  if (!found) return newSkillState(skillKey);
  return {
    ...newSkillState(skillKey),
    ...found,
    recentVariants: Array.isArray(found.recentVariants) ? found.recentVariants : [],
    recent: Array.isArray(found.recent) ? found.recent : [],
  };
}

export type AttemptKind = "perfect" | "ok" | "struggled";

/**
 * How an attempt counts:
 *  - perfect: right at the first try with no hint (confidence goes up; from the confirm level
 *    upwards two perfect answers in a row are needed);
 *  - struggled: not finished, two or more wrong tries, or any wrong try when there were only two
 *    answers to choose from, because a wrong tap among two could have been a lucky guess
 *    (confidence goes down and the item comes back soon);
 *  - ok: anything else (confidence stays).
 */
export function classify(attempt: Attempt): AttemptKind {
  const misses = Math.max(0, attempt.misses | 0);
  const hints = Math.max(0, attempt.hintsUsed | 0);
  if (!attempt.correct) return "struggled";
  if (misses >= 2 || (misses >= 1 && (attempt.optionCount ?? 4) <= 2)) return "struggled";
  if (misses === 0 && hints === 0) return "perfect";
  return "ok";
}

const clampConfidence = (n: number): SkillState["confidence"] =>
  Math.max(0, Math.min(4, n)) as SkillState["confidence"];

/** Hours until a skill at this confidence is due again. */
export function intervalHours(confidence: number, rules: EngineRules = ENGINE_RULES): number {
  return rules.intervalHours[clampConfidence(confidence)];
}

/**
 * The skill's state after one attempt. It uses only the attempt and the time it happened; it
 * never reads a clock. A perfect answer raises confidence and pushes the next review further
 * away; a struggle lowers it and brings the item back in minutes; an okay answer keeps the
 * confidence and the same interval.
 */
export function updateMastery(
  skill: SkillState,
  attempt: Attempt,
  now: number,
  rules: EngineRules = ENGINE_RULES,
): SkillState {
  const kind = classify(attempt);
  // Higher up, a perfect answer only counts for promotion if the one before it was perfect too.
  const confirmed =
    skill.confidence < rules.confirmFromConfidence ||
    skill.recent[skill.recent.length - 1]?.success === true;
  const confidence = clampConfidence(
    skill.confidence + (kind === "perfect" && confirmed ? 1 : kind === "struggled" ? -1 : 0),
  );
  const nextDueAt =
    kind === "struggled"
      ? now + rules.retryMinutes * MINUTE_MS
      : now + intervalHours(confidence, rules) * HOUR_MS;
  const outcome: Outcome = { at: now, success: kind === "perfect" };
  const variants = attempt.variant
    ? [...skill.recentVariants, attempt.variant].slice(-rules.recentVariants)
    : skill.recentVariants;
  return {
    ...skill,
    confidence,
    exposures: skill.exposures + 1,
    lastPracticedAt: now,
    nextDueAt,
    consecutiveMisses: kind === "struggled" ? skill.consecutiveMisses + 1 : 0,
    recentVariants: variants,
    recent: [...skill.recent, outcome].slice(-3),
  };
}

/** The learner state after one attempt (the input is not changed). */
export function applyAttempt(
  state: LearnerState,
  attempt: Attempt,
  now: number,
  rules: EngineRules = ENGINE_RULES,
): LearnerState {
  return {
    skills: {
      ...state.skills,
      [attempt.skillKey]: updateMastery(skillOf(state, attempt.skillKey), attempt, now, rules),
    },
  };
}

/**
 * Recent first-try success across all skills (0 to 1), or null when nothing has been practised.
 * It looks at the latest `paceWindow` outcomes by time, and decides how many new items to add.
 */
export function recentSuccess(
  state: LearnerState | undefined | null,
  rules: EngineRules = ENGINE_RULES,
): number | null {
  const all: Outcome[] = [];
  for (const skill of Object.values(state?.skills ?? {})) {
    if (Array.isArray(skill?.recent)) all.push(...skill.recent);
  }
  if (all.length === 0) return null;
  const latest = all.sort((a, b) => b.at - a.at).slice(0, rules.paceWindow);
  return latest.filter((o) => o.success).length / latest.length;
}

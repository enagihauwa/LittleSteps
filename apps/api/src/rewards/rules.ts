import { parseRewardParams, type RewardRule, type RewardRuleParams } from "@littlesteps/shared";

/**
 * Everything the reward rules may look at, worked out from what the child has done (never from
 * the clock: no streaks, no coming back, nothing that is lost). Pure data, so each rule is easy
 * to test.
 */
export interface RewardFacts {
  /** Lessons the child has completed. */
  completedLessons: number;
  /**
   * Per published category (by slug) that has lessons suited to the child: how many of those
   * lessons are completed, how many there are, and whether the child has finished any activity
   * in it.
   */
  categories: Record<string, { completed: number; total: number; tried: boolean }>;
  /** The attempt that has just been finished. */
  attempt: { stars: number; hintsUsed: number; retries: number };
}

type Evaluators = {
  [R in RewardRule]: (params: RewardRuleParams<R>, facts: RewardFacts) => boolean;
};

/**
 * One function per rule type (open for extension: a new rule is a new entry here, a new settings
 * schema in the shared package, and a new `RewardRule` value). Each says whether the child has
 * earned the reward *now*; the service awards it once.
 */
const EVALUATORS: Evaluators = {
  FIRST_LESSON: (_params, facts) => facts.completedLessons >= 1,

  LESSONS_COMPLETED: (params, facts) => facts.completedLessons >= params.count,

  CATEGORY_COMPLETED: (params, facts) => {
    const category = facts.categories[params.categorySlug];
    return !!category && category.total > 0 && category.completed >= category.total;
  },

  ALL_CATEGORIES_TRIED: (_params, facts) => {
    const playable = Object.values(facts.categories).filter((c) => c.total > 0);
    return playable.length > 0 && playable.every((c) => c.tried);
  },

  // A game finished with no wrong tries and no hints at all (not merely three stars).
  PERFECT_ACTIVITY: (_params, facts) =>
    facts.attempt.hintsUsed === 0 && facts.attempt.retries === 0,
};

/**
 * Whether a reward's rule is met. Settings that do not fit the rule (a bad row) never earn
 * anything: the reward is simply skipped, so one mistake in the catalogue cannot break play.
 * Any other error is a bug and is thrown, so it cannot hide as "not earned".
 */
export function isEarned(rule: RewardRule, ruleParams: unknown, facts: RewardFacts): boolean {
  let params: unknown;
  try {
    params = parseRewardParams(rule, ruleParams);
  } catch (error) {
    // Only a bad catalogue row is skipped. Any other failure (a bug) must be loud, not hidden.
    if (error instanceof Error && error.name === "ZodError") return false;
    throw error;
  }
  return (EVALUATORS[rule] as (p: unknown, f: RewardFacts) => boolean)(params, facts);
}

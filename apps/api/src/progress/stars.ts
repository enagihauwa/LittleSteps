import type { ActivityType } from "@littlesteps/shared";

/**
 * How stars are worked out (ADR-007, FR-P2). One pure function with no database or clock, so
 * the rule is easy to test and to explain (docs/API_DOCUMENTATION.md, "Attempts and stars").
 *
 * A child who finishes an activity always gets at least one star; there is no way to lose one.
 *
 *   allowance = max(1, floor(units / 3))     how many wrong tries are "a few"
 *   3 stars   no hints, and wrong tries <= allowance
 *   2 stars   otherwise, if wrong tries <= 3 * allowance (a hint, or a few more tries)
 *   1 star    otherwise (finished, with a lot of help)
 *
 * `units` is how many separate things the child had to get right, worked out from the stored
 * content (never from what the client says): one per question for quizzes and flashcards, one per
 * pair for matching and memory, one per item for sorting and one per piece for a puzzle.
 */
export const RETRY_ALLOWANCE_DIVISOR = 3;
export const SOME_HELP_MULTIPLIER = 3;

export interface UnitsInput {
  type: ActivityType;
  config: Record<string, unknown>;
  /** How many options each question has. */
  questions: { optionCount: number }[];
}

/** How many separate things the child has to get right in this activity (at least 1). */
export function activityUnits({ type, config, questions }: UnitsInput): number {
  const options = questions.reduce((total, q) => total + q.optionCount, 0);
  let units: number;
  switch (type) {
    case "MATCHING":
    case "MEMORY":
      units = Math.floor(options / 2); // two options make a pair
      break;
    case "SORTING":
      units = options; // every option is a thing to sort
      break;
    case "PUZZLE": {
      const pieces = config["pieces"];
      units = typeof pieces === "number" ? pieces : questions.length;
      break;
    }
    default:
      units = questions.length; // flashcards, quizzes, counting: one per question
  }
  return Math.max(1, units);
}

/** How many wrong tries still count as "a few" for an activity of `units` things. */
export function retryAllowance(units: number): number {
  return Math.max(1, Math.floor(units / RETRY_ALLOWANCE_DIVISOR));
}

/** 1, 2 or 3 stars for a finished activity. */
export function calculateStars(input: {
  units: number;
  hintsUsed: number;
  retries: number;
}): 1 | 2 | 3 {
  const allowance = retryAllowance(input.units);
  if (input.hintsUsed === 0 && input.retries <= allowance) return 3;
  if (input.retries <= SOME_HELP_MULTIPLIER * allowance) return 2;
  return 1;
}

/**
 * How many questions were right at the first try. With a per-question list that is the number
 * with no wrong tries. Without one the best guess is that each wrong try was on a different
 * question, which is the most the child could have got right.
 */
export function firstTryCorrect(
  totalQuestions: number,
  retries: number,
  misses?: readonly number[],
): number {
  if (misses && misses.length > 0) {
    const missed = misses.filter((m) => m > 0).length;
    return Math.max(0, totalQuestions - missed);
  }
  return Math.max(0, totalQuestions - Math.min(totalQuestions, retries));
}

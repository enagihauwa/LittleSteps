/**
 * Practice suggestions for a parent (TKT-065, FR-D3). A small, transparent rule engine: a pure
 * function of simple counts, with the thresholds below as named constants, so a parent (or a
 * reviewer) can see exactly why an idea was shown. It makes **no claim about development or
 * ability**: it only points at things a family might enjoy playing together, in neutral words,
 * and every answer carries a fixed disclaimer.
 */

/** Below this many finished activities in all, there is not enough to suggest anything. */
export const MIN_ATTEMPTS_OVERALL = 3;
/** A lesson needs at least this many finished attempts before its help counts are used. */
export const MIN_LESSON_ATTEMPTS = 3;
/**
 * "Play it again" is suggested for a lesson when, on average, each finished attempt needed at
 * least this many second tries and hints together.
 */
export const HIGH_HELP_PER_ATTEMPT = 2;
/** At most this many suggestions are shown in all. */
export const MAX_SUGGESTIONS = 5;
/** At most this many "finish this lesson" and "try this category" ideas each. */
export const MAX_FINISH_IDEAS = 2;
export const MAX_TRY_IDEAS = 2;

/** Shown with every answer, even when there are no suggestions. */
export const PRACTICE_DISCLAIMER =
  "These ideas come from simple counts of what your child has played. They are not an assessment and do not say anything about how your child is developing. Every child learns at their own pace.";

/** Words that must never appear in what a parent reads here (whole words, any case). */
export const BANNED_CLAIM_WORDS = [
  "delay",
  "delayed",
  "behind",
  "weak",
  "weakness",
  "slow",
  "slower",
  "poor",
  "poorly",
  "failing",
  "failure",
  "struggle",
  "struggles",
  "struggling",
  "problem",
  "problems",
  "disorder",
  "diagnosis",
  "diagnose",
  "abnormal",
  "below",
  "average",
  "deficit",
  "concern",
  "worried",
  "worry",
] as const;

export interface LessonFacts {
  lessonId: string;
  lessonTitle: string;
  categorySlug: string;
  categoryTitle: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  /** Finished attempts in this lesson. */
  attempts: number;
  /** Wrong tries and hints added up over those attempts. */
  helpTotal: number;
  /** Activities of the lesson finished at least once, and activities in the lesson. */
  activitiesFinished: number;
  activitiesTotal: number;
}

export interface CategoryFacts {
  slug: string;
  title: string;
  /** Lessons suited to the child's age group. */
  lessonCount: number;
  /** Finished attempts in the whole category. */
  attempts: number;
}

export interface PracticeFacts {
  totalAttempts: number;
  lessons: LessonFacts[];
  categories: CategoryFacts[];
}

export type SuggestionKind = "PLAY_AGAIN" | "FINISH_LESSON" | "TRY_CATEGORY";

export interface Suggestion {
  kind: SuggestionKind;
  categorySlug: string;
  categoryTitle: string;
  lessonId: string | null;
  lessonTitle: string | null;
  /** Neutral words for a parent. */
  reason: string;
  /** The numbers the idea is based on, so it can be checked. */
  basedOn: Record<string, number>;
}

const oneDecimal = (n: number) => Math.round(n * 10) / 10;

/** The practice ideas for a child, in the order they are shown. Empty when there is too little data. */
export function suggestPractice(facts: PracticeFacts): Suggestion[] {
  if (facts.totalAttempts < MIN_ATTEMPTS_OVERALL) return [];

  const taken = new Set<string>();
  const out: Suggestion[] = [];

  // 1. Lessons that have needed several second tries and hints: playing them again could be fun.
  const again = facts.lessons
    .filter((l) => l.attempts >= MIN_LESSON_ATTEMPTS)
    .map((l) => ({ lesson: l, average: l.helpTotal / l.attempts }))
    .filter(({ average }) => average >= HIGH_HELP_PER_ATTEMPT)
    .sort(
      (a, b) => b.average - a.average || a.lesson.lessonTitle.localeCompare(b.lesson.lessonTitle),
    );
  for (const { lesson, average } of again) {
    taken.add(lesson.lessonId);
    out.push({
      kind: "PLAY_AGAIN",
      categorySlug: lesson.categorySlug,
      categoryTitle: lesson.categoryTitle,
      lessonId: lesson.lessonId,
      lessonTitle: lesson.lessonTitle,
      reason: `${lesson.lessonTitle} has had a few hints and second tries. Playing it again together could be fun.`,
      basedOn: { attempts: lesson.attempts, helpPerAttempt: oneDecimal(average) },
    });
  }

  // 2. Lessons that were started but not finished.
  const unfinished = facts.lessons
    .filter((l) => l.status === "IN_PROGRESS" && !taken.has(l.lessonId))
    .sort(
      (a, b) =>
        b.activitiesFinished - a.activitiesFinished || a.lessonTitle.localeCompare(b.lessonTitle),
    )
    .slice(0, MAX_FINISH_IDEAS);
  for (const lesson of unfinished) {
    out.push({
      kind: "FINISH_LESSON",
      categorySlug: lesson.categorySlug,
      categoryTitle: lesson.categoryTitle,
      lessonId: lesson.lessonId,
      lessonTitle: lesson.lessonTitle,
      reason: `${lesson.lessonTitle} is part of the way through. Finishing it could be a nice next step.`,
      basedOn: {
        activitiesFinished: lesson.activitiesFinished,
        activitiesTotal: lesson.activitiesTotal,
      },
    });
  }

  // 3. Categories that have not been tried yet.
  const untried = facts.categories
    .filter((c) => c.lessonCount > 0 && c.attempts === 0)
    .slice(0, MAX_TRY_IDEAS);
  for (const category of untried) {
    out.push({
      kind: "TRY_CATEGORY",
      categorySlug: category.slug,
      categoryTitle: category.title,
      lessonId: null,
      lessonTitle: null,
      reason: `${category.title} has not been tried yet. It could be fun to look at it together.`,
      basedOn: { attempts: 0, lessons: category.lessonCount },
    });
  }

  return out.slice(0, MAX_SUGGESTIONS);
}

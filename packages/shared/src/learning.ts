import type { ActivityType, AgeGroup } from "./enums";

/**
 * The shapes the learning engine works with (packages/learning-engine, docs/ARCHITECTURE.md,
 * ADR-044). They hold only what and when a child practised: counts, times and a few variant ids.
 * Nothing here is a score about the child or a comparison with other children.
 */

/** One thing that can be practised: a letter, a number, a colour, an animal or an object. */
export interface CatalogueItem {
  /** Stable key such as "alphabet.b" (defined with the content). */
  skillKey: string;
  /** The category it belongs to; wrong answers are chosen from the same category. */
  category: string;
  /** Youngest age group the item suits. */
  minAgeGroup: AgeGroup;
  /** 1 easy, 2 middle, 3 harder: wrong answers are chosen at a similar level. */
  difficulty: 1 | 2 | 3;
  /** The kinds of activity that can practise it. */
  activityTypes: readonly ActivityType[];
}

export type Catalogue = readonly CatalogueItem[];

/** What happened when a child answered one question. */
export interface Attempt {
  skillKey: string;
  /** The child finished the question with the right answer (false if they stopped). */
  correct: boolean;
  /** Wrong tries before the right one. */
  misses: number;
  /** Hints shown. */
  hintsUsed: number;
  /** How many answers were on offer (2, 3 or 4). */
  optionCount?: number;
  /** The question variant that was asked (see PlannedQuestion.variant). */
  variant?: string;
}

/** A recent first-try success or not, with when it happened. */
export interface Outcome {
  at: number;
  /** True when the question was answered right at the first try, with no hint. */
  success: boolean;
}

/** What is remembered about one skill for one child. Never shown to the child. */
export interface SkillState {
  skillKey: string;
  /** 0 new or shaky to 4 secure. */
  confidence: 0 | 1 | 2 | 3 | 4;
  /** How many times it has been practised. */
  exposures: number;
  lastPracticedAt: number | null;
  /** When it is next due for review (milliseconds since 1970), or null if never practised. */
  nextDueAt: number | null;
  /** Struggles in a row (wrong tries beyond the allowance, or stopping). */
  consecutiveMisses: number;
  /** The last few question variants used, so the same question is not asked again at once. */
  recentVariants: string[];
  /** The last few outcomes, for the pace of new items. */
  recent: Outcome[];
}

export interface LearnerState {
  skills: Record<string, SkillState>;
}

export type QuestionRole = "easy-start" | "review" | "new" | "easy-finish";

/** One question the engine has chosen. */
export interface PlannedQuestion {
  skillKey: string;
  activityType: ActivityType;
  /** 1 to 4 answers on offer (fewer only when the catalogue is tiny). */
  optionCount: 1 | 2 | 3 | 4;
  /** The wrong answers (skill keys), shuffled. There are optionCount - 1 of them. */
  distractors: string[];
  /** "extra" gives more hints (after a struggle). */
  hints: "normal" | "extra";
  /** Identifies this exact question (type and wrong answers), to avoid repeating it. */
  variant: string;
  role: QuestionRole;
}

export interface SessionPlan {
  questions: PlannedQuestion[];
  /** How many of the questions introduce a new item. */
  newCount: number;
  /** How many items were due for review when the plan was made. */
  dueCount: number;
}

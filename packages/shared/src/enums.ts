/**
 * Enumerations shared by API and web. Values mirror the Prisma enums in
 * prisma/schema.prisma (docs/DATABASE_DESIGN.md); keep both in sync.
 * Defined as const arrays so they can drive zod enums and runtime checks.
 */

export const AGE_GROUPS = ["AGE_2", "AGE_3", "AGE_4", "AGE_5"] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export const ACTIVITY_TYPES = [
  "FLASHCARD",
  "MULTIPLE_CHOICE",
  "PICTURE_RECOGNITION",
  "MATCHING",
  "MEMORY",
  "PUZZLE",
  "SORTING",
  "COUNTING",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const PROGRESS_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"] as const;
export type ProgressStatus = (typeof PROGRESS_STATUSES)[number];

export const ATTEMPT_STATUSES = ["IN_PROGRESS", "COMPLETED", "ABANDONED"] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

export const REWARD_TYPES = ["BADGE", "MILESTONE"] as const;
export type RewardType = (typeof REWARD_TYPES)[number];

export const REWARD_RULES = [
  "FIRST_LESSON",
  "LESSONS_COMPLETED",
  "CATEGORY_COMPLETED",
  "ALL_CATEGORIES_TRIED",
  "PERFECT_ACTIVITY",
] as const;
export type RewardRule = (typeof REWARD_RULES)[number];

export const CONSENT_TYPES = ["PRIVACY_NOTICE", "TERMS", "PARENTAL_CONSENT"] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];

/** Category slugs seeded in the MVP (docs/PRD.md section 9a). */
export const CATEGORY_SLUGS = [
  "alphabet",
  "numbers",
  "colours-shapes",
  "animals",
  "objects",
] as const;
export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

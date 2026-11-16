import type { AgeGroup } from "./enums";

/** Fixed avatar set: children never upload photos (data minimisation). */
export const AVATAR_KEYS = [
  "fox",
  "bear",
  "bunny",
  "panda",
  "lion",
  "owl",
  "cat",
  "frog",
  "elephant",
  "penguin",
] as const;
export type AvatarKey = (typeof AVATAR_KEYS)[number];

/** Validation limits and defaults (docs/PRD.md, docs/DECISIONS.md ADR-011). */
export const LIMITS = {
  MAX_CHILDREN_PER_PARENT: 6,
  NICKNAME_MIN: 1,
  NICKNAME_MAX: 20,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 60,
  EMAIL_MAX: 254,
  PASSWORD_MIN: 10,
  PASSWORD_MAX: 128,
  BREAK_REMINDER_MIN_MINUTES: 5,
  BREAK_REMINDER_MAX_MINUTES: 120,
  BREAK_REMINDER_DEFAULT_MINUTES: 20,
  STARS_MIN: 0,
  STARS_MAX: 3,
  PAGE_SIZE_DEFAULT: 20,
  PAGE_SIZE_MAX: 100,
} as const;

/** Human-readable labels for age groups (UI text lives in web; this is the neutral default). */
export const AGE_GROUP_LABELS: Record<AgeGroup, string> = {
  AGE_2: "2 years",
  AGE_3: "3 years",
  AGE_4: "4 years",
  AGE_5: "5 years",
};

/** Numeric ordering for age-appropriateness checks (lesson.minAgeGroup <= child.ageGroup). */
export const AGE_GROUP_ORDER: Record<AgeGroup, number> = {
  AGE_2: 2,
  AGE_3: 3,
  AGE_4: 4,
  AGE_5: 5,
};

/** Returns true when content for `minAge` is suitable for a child in `childAge`. */
export function isAgeAppropriate(minAge: AgeGroup, childAge: AgeGroup): boolean {
  return AGE_GROUP_ORDER[minAge] <= AGE_GROUP_ORDER[childAge];
}

/**
 * The current versions of the policies a parent agrees to when registering (date strings). Bump a
 * version when the matching text changes; registrations that send an older one are refused so
 * nobody consents to text they were not shown. The texts themselves arrive with TKT-069.
 * The parental-consent statement is versioned together with the terms.
 */
export const POLICY_VERSIONS = {
  privacyNotice: "2026-11-16",
  terms: "2026-11-16",
} as const;

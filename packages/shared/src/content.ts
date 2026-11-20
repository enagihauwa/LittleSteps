import { z } from "zod";

import { ACTIVITY_TYPES, type ActivityType, AGE_GROUPS } from "./enums";
import { MEDIA_ASSETS } from "./media";

/**
 * How learning content is written and checked (docs/CONTENT_GUIDE.md). The seed data in
 * prisma/seed-data and the API both use these schemas, so content that passes here can always
 * be served. Content refers to pictures and sounds by KEY only, never by address.
 */

/** Pictures and sounds content may use. Grows as seed tickets add artwork and audio. */
export interface AssetManifest {
  mediaKeys: ReadonlySet<string>;
  audioKeys: ReadonlySet<string>;
}

/** Sounds that exist today (apps/web/public/audio) and the pictures in media.ts. */
export const DEFAULT_ASSET_MANIFEST: AssetManifest = {
  mediaKeys: new Set(Object.keys(MEDIA_ASSETS)),
  audioKeys: new Set(["chime", "pop", "sparkle"]),
};

const key = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,78}$/, "must be a lower-case key");
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be lower-case kebab-case");

// --- config per activity type (strict: unknown keys are errors) ------------------------------

const shuffle = z.boolean().default(true);

export const ACTIVITY_CONFIG_SCHEMAS = {
  FLASHCARD: z.strictObject({ autoSpeak: z.boolean().default(false) }),
  MULTIPLE_CHOICE: z.strictObject({ shuffleOptions: shuffle }),
  PICTURE_RECOGNITION: z.strictObject({ shuffleOptions: shuffle }),
  MATCHING: z.strictObject({ pairs: z.number().int().min(2).max(6) }),
  MEMORY: z.strictObject({ pairs: z.number().int().min(2).max(8) }),
  PUZZLE: z.strictObject({
    pieces: z.union([z.literal(2), z.literal(4), z.literal(6), z.literal(9)]),
  }),
  SORTING: z.strictObject({
    bins: z
      .array(z.strictObject({ key, label: z.string().min(1).max(40) }))
      .min(2)
      .max(4),
  }),
  COUNTING: z.strictObject({ max: z.number().int().min(1).max(20) }),
} satisfies Record<ActivityType, z.ZodType>;

/** Parses a stored config for its type, filling defaults. Throws a ZodError when invalid. */
export function parseActivityConfig(type: ActivityType, config: unknown): Record<string, unknown> {
  return ACTIVITY_CONFIG_SCHEMAS[type].parse(config ?? {}) as Record<string, unknown>;
}

// --- the seed-data shape ----------------------------------------------------------------------

const text = (max: number) => z.string().trim().min(1).max(max);

const optionSchema = z.strictObject({
  label: text(80).optional(),
  mediaKey: key.optional(),
  audioKey: key.optional(),
  isCorrect: z.boolean().default(false),
  matchGroup: key.optional(),
  sortOrder: z.number().int().min(0),
});

const questionSchema = z.strictObject({
  prompt: text(200).optional(),
  audioKey: key.optional(),
  mediaKey: key.optional(),
  sortOrder: z.number().int().min(0),
  options: z.array(optionSchema).max(12).default([]),
});

const activitySchema = z.strictObject({
  type: z.enum(ACTIVITY_TYPES),
  title: text(80),
  instruction: text(200).optional(),
  audioKey: key.optional(),
  config: z.record(z.string(), z.unknown()).default({}),
  sortOrder: z.number().int().min(0),
  questions: z.array(questionSchema).min(1).max(40),
});

const lessonSchema = z.strictObject({
  slug,
  title: text(80),
  iconKey: key.optional(),
  minAgeGroup: z.enum(AGE_GROUPS).default("AGE_2"),
  sortOrder: z.number().int().min(0),
  activities: z.array(activitySchema).min(1).max(20),
});

export const CATEGORY_COLOR_TOKENS = [
  "alphabet",
  "numbers",
  "colours-shapes",
  "animals",
  "objects",
] as const;

const categorySchema = z.strictObject({
  slug,
  title: text(80),
  description: text(300).optional(),
  iconKey: key,
  colorToken: z.enum(CATEGORY_COLOR_TOKENS),
  sortOrder: z.number().int().min(0),
  lessons: z.array(lessonSchema).min(1).max(60),
});

export const seedContentSchema = z.strictObject({ categories: z.array(categorySchema) });
export type SeedContent = z.input<typeof seedContentSchema>;

// --- validation -------------------------------------------------------------------------------

const hasAddress = (value: string) => /:\/\/|^\/|^data:|^javascript:/i.test(value);

/**
 * Checks content and returns every problem found, each with where it is (an empty list means
 * the content is good). Beyond the shapes above it enforces: only known media and audio keys;
 * every picture has words that say what it shows (a prompt or label: the text equivalent);
 * sort orders are unique; each activity type has the options it needs; no addresses anywhere.
 */
export function validateContent(
  content: unknown,
  manifest: AssetManifest = DEFAULT_ASSET_MANIFEST,
): string[] {
  const problems: string[] = [];
  const parsed = seedContentSchema.safeParse(content);
  if (!parsed.success) {
    return parsed.error.issues.map((i) => `${i.path.join(".") || "content"}: ${i.message}`);
  }
  const data = parsed.data;

  const uniqueOrder = (where: string, orders: number[]) => {
    if (new Set(orders).size !== orders.length) problems.push(`${where}: sortOrder is repeated`);
  };
  const checkMedia = (where: string, mediaKey?: string, audioKey?: string) => {
    if (mediaKey && !manifest.mediaKeys.has(mediaKey))
      problems.push(`${where}: unknown mediaKey "${mediaKey}"`);
    if (audioKey && !manifest.audioKeys.has(audioKey))
      problems.push(`${where}: unknown audioKey "${audioKey}"`);
  };

  uniqueOrder(
    "categories",
    data.categories.map((c) => c.sortOrder),
  );
  if (new Set(data.categories.map((c) => c.slug)).size !== data.categories.length) {
    problems.push("categories: a slug is repeated");
  }
  for (const category of data.categories) {
    const c = `category "${category.slug}"`;
    uniqueOrder(
      `${c} lessons`,
      category.lessons.map((l) => l.sortOrder),
    );
    if (new Set(category.lessons.map((l) => l.slug)).size !== category.lessons.length) {
      problems.push(`${c}: a lesson slug is repeated`);
    }
    for (const lesson of category.lessons) {
      const l = `${c} lesson "${lesson.slug}"`;
      uniqueOrder(
        `${l} activities`,
        lesson.activities.map((a) => a.sortOrder),
      );
      for (const activity of lesson.activities) {
        const a = `${l} activity "${activity.title}" (${activity.type})`;
        checkMedia(a, undefined, activity.audioKey);
        const config = ACTIVITY_CONFIG_SCHEMAS[activity.type].safeParse(activity.config);
        if (!config.success) {
          for (const issue of config.error.issues) {
            problems.push(`${a} config ${issue.path.join(".")}: ${issue.message}`);
          }
        }
        uniqueOrder(
          `${a} questions`,
          activity.questions.map((q) => q.sortOrder),
        );
        for (const question of activity.questions) {
          const q = `${a} question ${question.sortOrder}`;
          checkMedia(q, question.mediaKey, question.audioKey);
          if (question.mediaKey && !question.prompt) {
            problems.push(`${q}: a picture needs a prompt (its text equivalent)`);
          }
          if (question.prompt && hasAddress(question.prompt))
            problems.push(`${q}: prompt looks like an address`);
          uniqueOrder(
            `${q} options`,
            question.options.map((o) => o.sortOrder),
          );
          for (const option of question.options) {
            const o = `${q} option ${option.sortOrder}`;
            checkMedia(o, option.mediaKey, option.audioKey);
            if (option.mediaKey && !option.label) {
              problems.push(`${o}: a picture needs a label (its text equivalent)`);
            }
            if (!option.label && !option.mediaKey)
              problems.push(`${o}: needs a label or a picture`);
            if (option.label && hasAddress(option.label))
              problems.push(`${o}: label looks like an address`);
          }
          const correct = question.options.filter((o) => o.isCorrect).length;
          if (["MULTIPLE_CHOICE", "PICTURE_RECOGNITION", "COUNTING"].includes(activity.type)) {
            if (question.options.length < 2 || question.options.length > 4) {
              problems.push(`${q}: needs 2 to 4 options`);
            }
            if (correct !== 1)
              problems.push(`${q}: needs exactly one correct option (has ${correct})`);
          }
          if (["MATCHING", "SORTING"].includes(activity.type)) {
            const groups = question.options.map((o) => o.matchGroup);
            if (groups.some((g) => !g)) problems.push(`${q}: every option needs a matchGroup`);
            if (activity.type === "SORTING") {
              const bins = new Set(
                (activity.config as { bins?: { key: string }[] }).bins?.map((b) => b.key) ?? [],
              );
              for (const g of groups) {
                if (g && !bins.has(g))
                  problems.push(`${q}: matchGroup "${g}" is not one of the bins`);
              }
            }
          }
        }
      }
    }
  }
  return problems;
}

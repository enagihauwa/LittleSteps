import { z } from "zod";

import { REWARD_RULES, REWARD_TYPES, type RewardRule } from "./enums";
import { BANNED_FEEDBACK_WORDS } from "./feedback";

/**
 * The settings of each reward rule (`Reward.ruleParams`). Rules only look at what the child has
 * done, never at the clock: no streaks, no "come back tomorrow", nothing that can be lost
 * (ADR-010, FR-R4). A new rule is added by extending this map and the evaluator on the server.
 */
export const REWARD_RULE_PARAMS = {
  FIRST_LESSON: z.strictObject({}),
  LESSONS_COMPLETED: z.strictObject({ count: z.number().int().min(1).max(1000) }),
  CATEGORY_COMPLETED: z.strictObject({
    categorySlug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  }),
  ALL_CATEGORIES_TRIED: z.strictObject({}),
  PERFECT_ACTIVITY: z.strictObject({}),
} satisfies Record<RewardRule, z.ZodType>;

export type RewardRuleParams<R extends RewardRule> = z.infer<(typeof REWARD_RULE_PARAMS)[R]>;

/** The settings of a rule, checked; throws if they do not fit it. */
export function parseRewardParams<R extends RewardRule>(
  rule: R,
  params: unknown,
): RewardRuleParams<R> {
  return REWARD_RULE_PARAMS[rule].parse(params) as RewardRuleParams<R>;
}

const code = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be lower-case kebab-case");

export const seedRewardSchema = z.strictObject({
  code,
  title: z.string().min(1).max(80),
  description: z.string().min(1).max(200),
  type: z.enum(REWARD_TYPES),
  iconKey: z.string().min(1).max(60),
  ruleType: z.enum(REWARD_RULES),
  ruleParams: z.record(z.string(), z.unknown()),
  sortOrder: z.number().int().min(0),
});
export type SeedReward = z.infer<typeof seedRewardSchema>;

const words = (text: string): string[] => text.toLowerCase().match(/[a-z']+/g) ?? [];

/**
 * Checks a reward catalogue and returns what is wrong with it (an empty list means it is fine):
 * valid fields, unique codes and order, settings that fit each rule, and words a child would
 * never be shown negatively. `categorySlugs` (when given) must include every category a rule names.
 */
export function validateRewards(rewards: unknown, categorySlugs?: readonly string[]): string[] {
  const problems: string[] = [];
  const parsed = z.array(seedRewardSchema).safeParse(rewards);
  if (!parsed.success) {
    return parsed.error.issues.map((i) => `rewards.${i.path.join(".")}: ${i.message}`);
  }
  const codes = new Set<string>();
  const orders = new Set<number>();
  for (const reward of parsed.data) {
    const where = `reward "${reward.code}"`;
    if (codes.has(reward.code)) problems.push(`${where}: duplicate code`);
    codes.add(reward.code);
    if (orders.has(reward.sortOrder))
      problems.push(`${where}: duplicate sortOrder ${reward.sortOrder}`);
    orders.add(reward.sortOrder);

    const params = REWARD_RULE_PARAMS[reward.ruleType].safeParse(reward.ruleParams);
    if (!params.success) {
      problems.push(
        `${where}: settings do not fit ${reward.ruleType}: ${params.error.issues.map((i) => i.message).join("; ")}`,
      );
    } else if (reward.ruleType === "CATEGORY_COMPLETED" && categorySlugs) {
      const slug = (params.data as { categorySlug: string }).categorySlug;
      if (!categorySlugs.includes(slug)) problems.push(`${where}: unknown category "${slug}"`);
    }
    for (const text of [reward.title, reward.description]) {
      for (const bad of BANNED_FEEDBACK_WORDS) {
        if (words(text).includes(bad)) problems.push(`${where}: uses the word "${bad}"`);
      }
    }
  }
  return problems;
}

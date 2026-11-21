import { type SeedReward, validateRewards } from "@littlesteps/shared";

import type { PrismaClient } from "../generated/prisma/client";

/**
 * Puts the reward catalogue into the database (TKT-061). Safe to run again: rewards are matched
 * on their `code`, so nothing is duplicated and edits to the words, picture or rule are applied.
 * `isActive` is left alone on an existing reward, so a reward that was switched off stays off.
 * Rewards are never deleted (children keep what they earned): switch one off instead.
 */
export async function seedRewards(
  prisma: PrismaClient,
  rewards: SeedReward[],
  categorySlugs?: readonly string[],
): Promise<{ rewards: number }> {
  const problems = validateRewards(rewards, categorySlugs);
  if (problems.length > 0) {
    throw new Error(`Rewards are not valid:\n- ${problems.join("\n- ")}`);
  }
  await prisma.$transaction(
    rewards.map((reward) =>
      prisma.reward.upsert({
        where: { code: reward.code },
        create: { ...reward, ruleParams: reward.ruleParams as object },
        update: {
          title: reward.title,
          description: reward.description,
          type: reward.type,
          iconKey: reward.iconKey,
          ruleType: reward.ruleType,
          ruleParams: reward.ruleParams as object,
          sortOrder: reward.sortOrder,
        },
      }),
    ),
  );
  return { rewards: rewards.length };
}

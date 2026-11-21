import type { AgeGroup } from "@littlesteps/shared";
import { Injectable } from "@nestjs/common";

import { allowedAgeGroups } from "../categories/categories.service";
import { ChildrenService } from "../children/children.service";
import type { Prisma, Reward } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { RewardDto, ShelfRewardDto } from "./rewards.dto";
import { isEarned, type RewardFacts } from "./rules";

type Tx = Prisma.TransactionClient;

/** The name of the lock for one child's rewards (see `evaluate`). */
export const rewardLockKey = (childId: string) => `rewards:${childId}`;

const toDto = (r: Reward): RewardDto => ({
  code: r.code,
  title: r.title,
  description: r.description,
  type: r.type,
  iconKey: r.iconKey,
});

/**
 * Awards rewards (TKT-061): gentle badges for what a child has done. Called inside the
 * transaction that finishes an attempt, so a reward is never earned without the progress that
 * earned it. Each reward is awarded once, ever.
 */
@Injectable()
export class RewardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly children: ChildrenService,
  ) {}

  /**
   * Work out which active rewards the child has now earned and award the new ones. Returns only
   * the rewards awarded by this call.
   *
   * Two things make "exactly once" true even for simultaneous requests:
   *   - the unique `(childId, rewardId)` constraint, used with `ON CONFLICT DO NOTHING`
   *     (`skipDuplicates`), so a second insert changes nothing and is not reported as new;
   *   - a lock for the child, so two lessons finished at the same moment are checked one after
   *     the other and the second sees the first (otherwise both could stop one short of "five
   *     lessons" and neither would award it).
   */
  async evaluate(
    tx: Tx,
    child: { id: string; ageGroup: AgeGroup },
    attempt: { id: string; stars: number; hintsUsed: number; retries: number },
  ): Promise<RewardDto[]> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${rewardLockKey(child.id)}, 0))`;

    const [rewards, awarded] = await Promise.all([
      tx.reward.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      tx.childReward.findMany({ where: { childId: child.id }, select: { rewardId: true } }),
    ]);
    const have = new Set(awarded.map((a) => a.rewardId));
    const candidates = rewards.filter((r) => !have.has(r.id));
    if (candidates.length === 0) return [];

    const facts = await this.facts(tx, child, attempt);
    const earned = candidates.filter((r) => isEarned(r.ruleType, r.ruleParams, facts));
    if (earned.length === 0) return [];

    const inserted = await tx.childReward.createManyAndReturn({
      data: earned.map((r) => ({ childId: child.id, rewardId: r.id, attemptId: attempt.id })),
      skipDuplicates: true,
    });
    const newIds = new Set(inserted.map((i) => i.rewardId));
    return earned.filter((r) => newIds.has(r.id)).map(toDto);
  }

  /**
   * The child's reward shelf: every active reward in the catalogue's order, with the time the
   * child earned it (or null). A reward that was switched off later still shows if the child
   * earned it: nothing a child has earned is ever taken away.
   */
  async shelf(parentId: string, childId: string): Promise<ShelfRewardDto[]> {
    await this.children.findOwned(parentId, childId);
    const earned = await this.prisma.childReward.findMany({
      where: { childId },
      select: { rewardId: true, awardedAt: true },
    });
    const when = new Map(earned.map((e) => [e.rewardId, e.awardedAt]));
    const rewards = await this.prisma.reward.findMany({
      where: { OR: [{ isActive: true }, { id: { in: [...when.keys()] } }] },
      orderBy: { sortOrder: "asc" },
    });
    return rewards.map((r) => ({ ...toDto(r), earnedAt: when.get(r.id) ?? null }));
  }

  /** The rewards a finished attempt earned (the same answer however often it is asked). */
  async awardedBy(attemptId: string): Promise<RewardDto[]> {
    const rows = await this.prisma.childReward.findMany({
      where: { attemptId },
      include: { reward: true },
      orderBy: { reward: { sortOrder: "asc" } },
    });
    return rows.map((row) => toDto(row.reward));
  }

  private async facts(
    tx: Tx,
    child: { id: string; ageGroup: AgeGroup },
    attempt: { stars: number; hintsUsed: number; retries: number },
  ): Promise<RewardFacts> {
    const [categories, completed, played] = await Promise.all([
      tx.category.findMany({
        where: { isPublished: true },
        select: {
          slug: true,
          lessons: {
            where: { isPublished: true, minAgeGroup: { in: allowedAgeGroups(child.ageGroup) } },
            select: { id: true },
          },
        },
      }),
      tx.progress.findMany({
        where: { childId: child.id, status: "COMPLETED", lesson: { isPublished: true } },
        select: { lessonId: true },
      }),
      tx.activityAttempt.findMany({
        where: { childId: child.id, status: "COMPLETED" },
        distinct: ["lessonId"],
        select: { lessonId: true },
      }),
    ]);
    const completedLessons = new Set(completed.map((p) => p.lessonId));
    const playedLessons = new Set(played.map((p) => p.lessonId));

    return {
      completedLessons: completedLessons.size,
      categories: Object.fromEntries(
        categories.map((c) => [
          c.slug,
          {
            total: c.lessons.length,
            completed: c.lessons.filter((l) => completedLessons.has(l.id)).length,
            tried: c.lessons.some((l) => playedLessons.has(l.id)),
          },
        ]),
      ),
      attempt,
    };
  }
}

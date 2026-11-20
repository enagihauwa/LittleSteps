import { Injectable } from "@nestjs/common";

import { allowedAgeGroups } from "../categories/categories.service";
import { ChildrenService } from "../children/children.service";
import type { Prisma } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { aggregateLesson } from "./aggregate";
import type { LessonProgressDto, ProgressCategoryDto } from "./progress.dto";

type Tx = Prisma.TransactionClient;

/** The name of the lock for one child's progress in one lesson (see `lockLesson`). */
export const lessonLockKey = (childId: string, lessonId: string) =>
  `progress:${childId}:${lessonId}`;

/** Keeps each child's lesson progress up to date and reads it back (TKT-058). */
@Injectable()
export class ProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly children: ChildrenService,
  ) {}

  /**
   * Take the lock for one child's progress in one lesson, held until the transaction ends. Two
   * activities finished at the same moment then update the lesson one after the other, so the
   * second sees the first and the lesson cannot be missed as complete.
   */
  async lockLesson(tx: Tx, childId: string, lessonId: string): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lessonLockKey(childId, lessonId)}, 0))`;
  }

  /**
   * Bring the child's progress in the lesson up to date after an attempt was finished. Call inside
   * the transaction that completed the attempt, after `lockLesson`. Creates the row on the first
   * finished attempt; stars never go down and the completion time is set once.
   */
  async recordCompletion(tx: Tx, childId: string, lessonId: string, now: Date): Promise<void> {
    const activities = await tx.activity.findMany({
      where: { lessonId, isPublished: true },
      select: { id: true },
    });
    const best = await tx.activityAttempt.groupBy({
      by: ["activityId"],
      where: { childId, lessonId, status: "COMPLETED" },
      _max: { stars: true },
    });
    const starsByActivity = new Map(best.map((b) => [b.activityId, b._max.stars ?? 0]));
    const previous = await tx.progress.findUnique({
      where: { childId_lessonId: { childId, lessonId } },
    });

    const result = aggregateLesson({
      activityStars: activities.map((a) => starsByActivity.get(a.id)),
      previous,
    });
    await tx.progress.upsert({
      where: { childId_lessonId: { childId, lessonId } },
      create: {
        childId,
        lessonId,
        status: result.status,
        bestStars: result.bestStars,
        completedAt: result.status === "COMPLETED" ? now : null,
        lastPlayedAt: now,
      },
      update: {
        status: result.status,
        bestStars: result.bestStars,
        completedAt: previous?.completedAt ?? (result.status === "COMPLETED" ? now : null),
        lastPlayedAt: now,
      },
    });
  }

  /** The child's progress in one lesson as the attempt response shows it. */
  async lessonProgress(childId: string, lessonId: string): Promise<LessonProgressDto> {
    const row = await this.prisma.progress.findUnique({
      where: { childId_lessonId: { childId, lessonId } },
      select: { status: true, bestStars: true },
    });
    return {
      lessonId,
      status: row?.status ?? "NOT_STARTED",
      bestStars: row?.bestStars ?? 0,
    };
  }

  /** Progress for every published category and every lesson suited to the child. */
  async read(parentId: string, childId: string): Promise<ProgressCategoryDto[]> {
    const child = await this.children.findOwned(parentId, childId);
    const categories = await this.prisma.category.findMany({
      where: { isPublished: true },
      orderBy: { sortOrder: "asc" },
      include: {
        lessons: {
          where: { isPublished: true, minAgeGroup: { in: allowedAgeGroups(child.ageGroup) } },
          orderBy: { sortOrder: "asc" },
          include: { progress: { where: { childId } } },
        },
      },
    });
    return categories.map((c) => {
      const lessons = c.lessons.map((l) => {
        const p = l.progress[0];
        return {
          id: l.id,
          slug: l.slug,
          title: l.title,
          status: p?.status ?? ("NOT_STARTED" as const),
          bestStars: p?.bestStars ?? 0,
          completedAt: p?.completedAt ?? null,
          lastPlayedAt: p?.lastPlayedAt ?? null,
        };
      });
      return {
        slug: c.slug,
        title: c.title,
        lessonCount: lessons.length,
        completedCount: lessons.filter((l) => l.status === "COMPLETED").length,
        stars: lessons.reduce((sum, l) => sum + l.bestStars, 0),
        lessons,
      };
    });
  }
}

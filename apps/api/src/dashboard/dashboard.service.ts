import { Injectable } from "@nestjs/common";

import { allowedAgeGroups } from "../categories/categories.service";
import { ChildrenService } from "../children/children.service";
import { PrismaService } from "../prisma/prisma.service";
import type { CompletedLessonDto, DashboardSummaryDto } from "./dashboard.dto";

/**
 * What a parent sees about one child (TKT-064). Everything is worked out from the stored
 * progress, attempts and rewards in a fixed number of queries (no query per lesson or category),
 * using the indexes on `childId`.
 */
@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly children: ChildrenService,
  ) {}

  async summary(parentId: string, childId: string): Promise<DashboardSummaryDto> {
    const child = await this.children.findOwned(parentId, childId);

    const [categories, finished, lastAttempt, earned, shelfTotal] = await Promise.all([
      // Every published category with the lessons this child can play and their progress.
      this.prisma.category.findMany({
        where: { isPublished: true },
        orderBy: { sortOrder: "asc" },
        select: {
          slug: true,
          title: true,
          lessons: {
            where: { isPublished: true, minAgeGroup: { in: allowedAgeGroups(child.ageGroup) } },
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              title: true,
              progress: {
                where: { childId },
                select: { status: true, bestStars: true, completedAt: true },
              },
            },
          },
        },
      }),
      // The lessons in which the child has finished at least one activity.
      this.prisma.activityAttempt.findMany({
        where: { childId, status: "COMPLETED" },
        distinct: ["lessonId"],
        select: { lessonId: true },
      }),
      this.prisma.activityAttempt.aggregate({
        where: { childId, status: "COMPLETED" },
        _max: { completedAt: true },
      }),
      this.prisma.childReward.count({ where: { childId } }),
      // The shelf: active rewards, plus any switched off later that this child earned.
      this.prisma.reward.count({
        where: { OR: [{ isActive: true }, { awards: { some: { childId } } }] },
      }),
    ]);

    const playedLessons = new Set(finished.map((f) => f.lessonId));
    const completedLessons: CompletedLessonDto[] = [];
    let totalStars = 0;
    let lessonTotal = 0;

    const categorySummaries = categories.map((category) => {
      let completedCount = 0;
      let stars = 0;
      let explored = false;
      for (const lesson of category.lessons) {
        const progress = lesson.progress[0];
        stars += progress?.bestStars ?? 0;
        if (playedLessons.has(lesson.id)) explored = true;
        if (progress?.status === "COMPLETED" && progress.completedAt) {
          completedCount++;
          completedLessons.push({
            id: lesson.id,
            title: lesson.title,
            categorySlug: category.slug,
            categoryTitle: category.title,
            bestStars: progress.bestStars,
            completedAt: progress.completedAt,
          });
        }
      }
      totalStars += stars;
      lessonTotal += category.lessons.length;
      return {
        slug: category.slug,
        title: category.title,
        lessonCount: category.lessons.length,
        completedCount,
        stars,
        explored,
      };
    });

    return {
      totalStars,
      lessons: { completed: completedLessons.length, total: lessonTotal },
      categories: categorySummaries,
      categoriesExplored: categorySummaries.filter((c) => c.explored).length,
      rewards: { earned, total: shelfTotal },
      lastPlayedAt: lastAttempt._max.completedAt,
      completedLessons: completedLessons.sort(
        (a, b) => b.completedAt.getTime() - a.completedAt.getTime(),
      ),
    };
  }
}

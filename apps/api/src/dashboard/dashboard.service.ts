import { Injectable } from "@nestjs/common";

import { allowedAgeGroups } from "../categories/categories.service";
import { ChildrenService } from "../children/children.service";
import { PrismaService } from "../prisma/prisma.service";
import type {
  CompletedLessonDto,
  DashboardSummaryDto,
  HistoryPageDto,
  PracticeDto,
} from "./dashboard.dto";
import {
  type CategoryFacts,
  type LessonFacts,
  PRACTICE_DISCLAIMER,
  suggestPractice,
} from "./practice-rules";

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

  /**
   * The activities a child has finished, newest first, a page at a time. Only finished attempts
   * are listed (a started or abandoned one is not "history"); ties are broken by id so pages never
   * repeat or skip an item.
   */
  async history(
    parentId: string,
    childId: string,
    page: number,
    pageSize: number,
  ): Promise<HistoryPageDto> {
    await this.children.findOwned(parentId, childId);
    const where = { childId, status: "COMPLETED" as const };
    const [total, rows] = await Promise.all([
      this.prisma.activityAttempt.count({ where }),
      this.prisma.activityAttempt.findMany({
        where,
        orderBy: [{ completedAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          completedAt: true,
          stars: true,
          hintsUsed: true,
          retries: true,
          activity: {
            select: {
              id: true,
              title: true,
              type: true,
              lesson: {
                select: { title: true, category: { select: { slug: true, title: true } } },
              },
            },
          },
        },
      }),
    ]);
    return {
      items: rows.map((row) => ({
        attemptId: row.id,
        completedAt: row.completedAt as Date,
        stars: row.stars,
        hintsUsed: row.hintsUsed,
        retries: row.retries,
        activity: { id: row.activity.id, title: row.activity.title, type: row.activity.type },
        lessonTitle: row.activity.lesson.title,
        categorySlug: row.activity.lesson.category.slug,
        categoryTitle: row.activity.lesson.category.title,
      })),
      page,
      pageSize,
      total,
    };
  }

  /**
   * Gentle ideas for what to play together, from the rule engine in `practice-rules.ts`. The
   * facts are gathered in three queries; the rules themselves are pure.
   */
  async practice(parentId: string, childId: string): Promise<PracticeDto> {
    const child = await this.children.findOwned(parentId, childId);
    const [categories, perLesson, finishedActivities] = await Promise.all([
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
              progress: { where: { childId }, select: { status: true } },
              _count: { select: { activities: { where: { isPublished: true } } } },
            },
          },
        },
      }),
      this.prisma.activityAttempt.groupBy({
        by: ["lessonId"],
        where: { childId, status: "COMPLETED" },
        _count: { _all: true },
        _sum: { retries: true, hintsUsed: true },
      }),
      this.prisma.activityAttempt.findMany({
        where: { childId, status: "COMPLETED" },
        distinct: ["activityId"],
        select: { lessonId: true },
      }),
    ]);

    const byLesson = new Map(perLesson.map((p) => [p.lessonId, p]));
    const activitiesDone = new Map<string, number>();
    for (const f of finishedActivities) {
      activitiesDone.set(f.lessonId, (activitiesDone.get(f.lessonId) ?? 0) + 1);
    }

    const lessons: LessonFacts[] = [];
    const categoryFacts: CategoryFacts[] = [];
    for (const category of categories) {
      let categoryAttempts = 0;
      for (const lesson of category.lessons) {
        const row = byLesson.get(lesson.id);
        const attempts = row?._count._all ?? 0;
        categoryAttempts += attempts;
        lessons.push({
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          categorySlug: category.slug,
          categoryTitle: category.title,
          status: lesson.progress[0]?.status ?? "NOT_STARTED",
          attempts,
          helpTotal: (row?._sum.retries ?? 0) + (row?._sum.hintsUsed ?? 0),
          activitiesFinished: activitiesDone.get(lesson.id) ?? 0,
          activitiesTotal: lesson._count.activities,
        });
      }
      categoryFacts.push({
        slug: category.slug,
        title: category.title,
        lessonCount: category.lessons.length,
        attempts: categoryAttempts,
      });
    }
    const totalAttempts = perLesson.reduce((n, p) => n + p._count._all, 0);

    return {
      disclaimer: PRACTICE_DISCLAIMER,
      suggestions: suggestPractice({ totalAttempts, lessons, categories: categoryFacts }),
    };
  }
}

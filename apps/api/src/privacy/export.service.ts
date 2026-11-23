import { Injectable } from "@nestjs/common";

import { Prisma } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";

export const EXPORT_FORMAT = "littlesteps-export-v1";

/** What one child's export holds: everything stored about them, and nothing about anyone else. */
const CHILD_EXPORT_SELECT = {
  id: true,
  nickname: true,
  ageGroup: true,
  avatarKey: true,
  createdAt: true,
  progress: {
    orderBy: { lesson: { sortOrder: "asc" } },
    select: {
      status: true,
      bestStars: true,
      completedAt: true,
      lastPlayedAt: true,
      lesson: { select: { title: true, category: { select: { title: true } } } },
    },
  },
  attempts: {
    orderBy: [{ startedAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      status: true,
      stars: true,
      correctCount: true,
      totalQuestions: true,
      hintsUsed: true,
      retries: true,
      answers: true,
      startedAt: true,
      completedAt: true,
      activity: {
        select: { title: true, type: true, lesson: { select: { title: true } } },
      },
    },
  },
  rewards: {
    orderBy: [{ awardedAt: "asc" }, { id: "asc" }],
    select: { awardedAt: true, reward: { select: { code: true, title: true } } },
  },
} satisfies Prisma.ChildSelect;

/**
 * A parent's right to a copy of their data (TKT-070). The export is built from explicit field
 * lists, so a column added to a table later is **not** exported until it is added here (a test
 * checks the lists against the schema), and secrets never can be: no password hash, no session
 * or reset token, and no other parent's data, because every query starts from the signed-in
 * parent's id.
 */
@Injectable()
export class ExportService {
  constructor(private readonly prisma: PrismaService) {}

  private async childExport(parentId: string, childId?: string) {
    const rows = await this.prisma.child.findMany({
      where: { parentId, ...(childId ? { id: childId } : {}) },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: CHILD_EXPORT_SELECT,
    });
    return rows.map((c) => ({
      id: c.id,
      nickname: c.nickname,
      ageGroup: c.ageGroup,
      avatarKey: c.avatarKey,
      createdAt: c.createdAt,
      lessonProgress: c.progress.map((p) => ({
        lesson: p.lesson.title,
        category: p.lesson.category.title,
        status: p.status,
        bestStars: p.bestStars,
        completedAt: p.completedAt,
        lastPlayedAt: p.lastPlayedAt,
      })),
      attempts: c.attempts.map((a) => ({
        attemptId: a.id,
        activity: a.activity.title,
        activityType: a.activity.type,
        lesson: a.activity.lesson.title,
        status: a.status,
        stars: a.stars,
        correctCount: a.correctCount,
        totalQuestions: a.totalQuestions,
        hintsUsed: a.hintsUsed,
        retries: a.retries,
        answers: a.answers,
        startedAt: a.startedAt,
        completedAt: a.completedAt,
      })),
      badges: c.rewards.map((r) => ({
        code: r.reward.code,
        title: r.reward.title,
        earnedAt: r.awardedAt,
      })),
    }));
  }

  /** The parent, their consent records and every child with all their learning data. */
  async forParent(parentId: string) {
    const [parent, consents, children] = await Promise.all([
      this.prisma.parent.findUniqueOrThrow({
        where: { id: parentId },
        select: {
          id: true,
          email: true,
          displayName: true,
          breakReminderMinutes: true,
          createdAt: true,
        },
      }),
      this.prisma.consentRecord.findMany({
        where: { parentId },
        orderBy: [{ acceptedAt: "asc" }, { id: "asc" }],
        select: { type: true, version: true, acceptedAt: true },
      }),
      this.childExport(parentId),
    ]);
    return { format: EXPORT_FORMAT, exportedAt: new Date(), parent, consents, children };
  }

  /** One child, who must belong to the parent (the caller has checked). */
  async forChild(parentId: string, childId: string) {
    const [child] = await this.childExport(parentId, childId);
    return { format: EXPORT_FORMAT, exportedAt: new Date(), child };
  }
}

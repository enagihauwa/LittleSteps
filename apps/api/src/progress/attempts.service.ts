import { isAgeAppropriate, parseActivityConfig } from "@littlesteps/shared";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from "@nestjs/common";

import { ChildrenService } from "../children/children.service";
import type { ActivityAttempt } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { RewardsService } from "../rewards/rewards.service";
import type {
  AttemptResultDto,
  AttemptStartedDto,
  CompleteAttemptDto,
  StartAttemptDto,
} from "./attempts.dto";
import { ProgressService } from "./progress.service";
import { activityUnits, calculateStars, firstTryCorrect } from "./stars";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An attempt that is not finished within a day is abandoned (the child went away). */
export const ATTEMPT_EXPIRY_MS = 24 * 60 * 60 * 1000;

const expiresAt = (startedAt: Date) => new Date(startedAt.getTime() + ATTEMPT_EXPIRY_MS);

const EXPIRED = {
  message: "This attempt has expired. Start the activity again.",
  code: "CONFLICT",
} as const;

function toResult(
  attempt: ActivityAttempt,
  lessonProgress: AttemptResultDto["lessonProgress"],
  newRewards: AttemptResultDto["newRewards"],
): AttemptResultDto {
  return {
    id: attempt.id,
    activityId: attempt.activityId,
    lessonId: attempt.lessonId,
    status: "COMPLETED",
    stars: attempt.stars,
    correctCount: attempt.correctCount,
    totalQuestions: attempt.totalQuestions,
    hintsUsed: attempt.hintsUsed,
    retries: attempt.retries,
    completedAt: attempt.completedAt as Date,
    lessonProgress,
    newRewards,
  };
}

/**
 * Records and scores attempts (ADR-007). The app answers instantly in the browser, but the server
 * is the only place that decides stars: it takes what the child did (hints, wrong tries), checks
 * it against the stored content, and works the stars out itself. A request can never carry stars.
 */
@Injectable()
export class AttemptsService {
  private readonly log = new Logger(AttemptsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly children: ChildrenService,
    private readonly progress: ProgressService,
    private readonly rewards: RewardsService,
  ) {}

  /**
   * Start an attempt at a published activity suited to the child's age. Earlier unfinished
   * attempts at the same activity, and any older than a day, are marked abandoned.
   */
  async start(parentId: string, childId: string, dto: StartAttemptDto): Promise<AttemptStartedDto> {
    const child = await this.children.findOwned(parentId, childId);
    const activity = await this.prisma.activity.findFirst({
      where: {
        id: dto.activityId,
        isPublished: true,
        lesson: { isPublished: true, category: { isPublished: true } },
      },
      select: {
        id: true,
        lessonId: true,
        lesson: { select: { minAgeGroup: true } },
        _count: { select: { questions: true } },
      },
    });
    // Not found, unpublished and too advanced for this child all look the same.
    if (!activity || !isAgeAppropriate(activity.lesson.minAgeGroup, child.ageGroup)) {
      throw new NotFoundException({ message: "Activity not found", code: "NOT_FOUND" });
    }

    const now = new Date();
    const attempt = await this.prisma.$transaction(async (tx) => {
      await tx.activityAttempt.updateMany({
        where: {
          childId,
          status: "IN_PROGRESS",
          OR: [
            { activityId: activity.id },
            { startedAt: { lt: new Date(now.getTime() - ATTEMPT_EXPIRY_MS) } },
          ],
        },
        data: { status: "ABANDONED" },
      });
      return tx.activityAttempt.create({
        data: {
          childId,
          activityId: activity.id,
          lessonId: activity.lessonId,
          totalQuestions: activity._count.questions,
          startedAt: now,
        },
      });
    });
    return {
      id: attempt.id,
      activityId: attempt.activityId,
      lessonId: attempt.lessonId,
      status: "IN_PROGRESS",
      totalQuestions: attempt.totalQuestions,
      startedAt: attempt.startedAt,
      expiresAt: expiresAt(attempt.startedAt),
    };
  }

  /**
   * Finish an attempt. The same call twice gives the same answer (the second changes nothing),
   * so a retry after a dropped connection is safe, and so are two taps at once.
   */
  async complete(
    parentId: string,
    childId: string,
    attemptId: string,
    dto: CompleteAttemptDto,
  ): Promise<AttemptResultDto> {
    const child = await this.children.findOwned(parentId, childId);
    // The attempt must be this child's: another child's attempt is a 404 like a missing one.
    const attempt = UUID.test(attemptId)
      ? await this.prisma.activityAttempt.findFirst({ where: { id: attemptId, childId } })
      : null;
    if (!attempt) throw new NotFoundException({ message: "Attempt not found", code: "NOT_FOUND" });

    if (attempt.status === "COMPLETED") {
      return toResult(
        attempt,
        await this.progress.lessonProgress(childId, attempt.lessonId),
        await this.rewards.awardedBy(attempt.id),
      );
    }
    if (attempt.status === "ABANDONED" || expiresAt(attempt.startedAt) < new Date()) {
      if (attempt.status === "IN_PROGRESS") {
        await this.prisma.activityAttempt.updateMany({
          where: { id: attempt.id, status: "IN_PROGRESS" },
          data: { status: "ABANDONED" },
        });
      }
      throw new ConflictException(EXPIRED);
    }

    const activity = await this.prisma.activity.findUniqueOrThrow({
      where: { id: attempt.activityId },
      select: {
        type: true,
        config: true,
        questions: { select: { id: true, _count: { select: { options: true } } } },
      },
    });

    // Checked against the stored questions, never trusted.
    const answers = dto.answers ?? [];
    const known = new Set(activity.questions.map((q) => q.id));
    const seen = new Set<string>();
    for (const answer of answers) {
      if (!known.has(answer.questionId) || seen.has(answer.questionId)) {
        throw new BadRequestException({
          message: "Some answers do not belong to this activity",
          code: "VALIDATION_FAILED",
          details: [{ field: "answers", message: "Unknown or repeated question" }],
        });
      }
      seen.add(answer.questionId);
    }
    if (answers.length > 0 && answers.reduce((n, a) => n + a.misses, 0) !== dto.retries) {
      throw new BadRequestException({
        message: "The wrong tries do not add up",
        code: "VALIDATION_FAILED",
        details: [{ field: "retries", message: "Must equal the total of the answers' misses" }],
      });
    }

    let config: Record<string, unknown>;
    try {
      config = parseActivityConfig(activity.type, activity.config);
    } catch {
      this.log.error(`Activity ${attempt.activityId} has a config that does not match its type`);
      throw new InternalServerErrorException();
    }
    const units = activityUnits({
      type: activity.type,
      config,
      questions: activity.questions.map((q) => ({ optionCount: q._count.options })),
    });
    const stars = calculateStars({ units, hintsUsed: dto.hintsUsed, retries: dto.retries });
    const total = activity.questions.length;
    const misses = answers.length > 0 ? answers.map((a) => a.misses) : undefined;

    const done = await this.prisma.$transaction(async (tx) => {
      // Finishing two activities of one lesson at the same moment must update the lesson one
      // after the other, so take the lesson's lock first.
      await this.progress.lockLesson(tx, childId, attempt.lessonId);
      // Only one request can turn IN_PROGRESS into COMPLETED; the other changes nothing and
      // reads the stored result below.
      const changed = await tx.activityAttempt.updateMany({
        where: { id: attempt.id, status: "IN_PROGRESS" },
        data: {
          status: "COMPLETED",
          stars,
          correctCount: firstTryCorrect(total, dto.retries, misses),
          totalQuestions: total,
          hintsUsed: dto.hintsUsed,
          retries: dto.retries,
          answers: answers.map((a) => ({ q: a.questionId, m: a.misses })),
          completedAt: new Date(),
        },
      });
      // Lesson progress and rewards are updated in this same transaction, so a reward is never
      // earned without the progress behind it (and is rolled back with it).
      if (changed.count === 1) {
        await this.progress.recordCompletion(tx, childId, attempt.lessonId, new Date());
        await this.rewards.evaluate(tx, child, {
          id: attempt.id,
          stars,
          hintsUsed: dto.hintsUsed,
          retries: dto.retries,
        });
      }
      return tx.activityAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    });

    // Lost a race with a request that abandoned it: the child can simply start again.
    if (done.status !== "COMPLETED") throw new ConflictException(EXPIRED);
    return toResult(
      done,
      await this.progress.lessonProgress(childId, done.lessonId),
      await this.rewards.awardedBy(done.id),
    );
  }
}

import { parseActivityConfig } from "@littlesteps/shared";
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service";
import type { ActivityDto } from "./activities.dto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class ActivitiesService {
  private readonly log = new Logger(ActivitiesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** A published activity (in a published lesson and category) with its questions and options. */
  async get(activityId: string): Promise<ActivityDto> {
    const activity = UUID.test(activityId)
      ? await this.prisma.activity.findFirst({
          where: {
            id: activityId,
            isPublished: true,
            lesson: { isPublished: true, category: { isPublished: true } },
          },
          include: {
            questions: {
              orderBy: { sortOrder: "asc" },
              include: { options: { orderBy: { sortOrder: "asc" } } },
            },
          },
        })
      : null;
    if (!activity)
      throw new NotFoundException({ message: "Activity not found", code: "NOT_FOUND" });

    let config: Record<string, unknown>;
    try {
      config = parseActivityConfig(activity.type, activity.config);
    } catch {
      // Seed validation should make this impossible; say so in the log, never to the client.
      this.log.error(`Activity ${activity.id} has a config that does not match ${activity.type}`);
      throw new InternalServerErrorException();
    }

    return {
      id: activity.id,
      lessonId: activity.lessonId,
      type: activity.type,
      title: activity.title,
      instruction: activity.instruction,
      audioKey: activity.audioKey,
      config,
      questions: activity.questions.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        audioKey: q.audioKey,
        mediaKey: q.mediaKey,
        options: q.options.map((o) => ({
          id: o.id,
          label: o.label,
          mediaKey: o.mediaKey,
          audioKey: o.audioKey,
          isCorrect: o.isCorrect,
          matchGroup: o.matchGroup,
        })),
      })),
    };
  }
}

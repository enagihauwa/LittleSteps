import { Injectable, NotFoundException } from "@nestjs/common";

import type { LessonDto } from "../categories/dto/content.dto";
import { PrismaService } from "../prisma/prisma.service";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class LessonsService {
  constructor(private readonly prisma: PrismaService) {}

  /** A published lesson (in a published category) with its published activities in order. */
  async get(lessonId: string): Promise<LessonDto> {
    const lesson = UUID.test(lessonId)
      ? await this.prisma.lesson.findFirst({
          where: { id: lessonId, isPublished: true, category: { isPublished: true } },
          include: {
            activities: {
              where: { isPublished: true },
              orderBy: { sortOrder: "asc" },
              select: { id: true, type: true, title: true },
            },
          },
        })
      : null;
    if (!lesson) throw new NotFoundException({ message: "Lesson not found", code: "NOT_FOUND" });
    return {
      id: lesson.id,
      slug: lesson.slug,
      title: lesson.title,
      iconKey: lesson.iconKey,
      minAgeGroup: lesson.minAgeGroup,
      activities: lesson.activities,
    };
  }
}

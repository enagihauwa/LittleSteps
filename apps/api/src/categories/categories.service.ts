import { AGE_GROUPS, type AgeGroup, isAgeAppropriate } from "@littlesteps/shared";
import { Injectable, NotFoundException } from "@nestjs/common";

import { ChildrenService } from "../children/children.service";
import { PrismaService } from "../prisma/prisma.service";
import type { CategoryDto, LessonSummaryDto } from "./dto/content.dto";

/** The age groups a child of `age` may see content for. */
export function allowedAgeGroups(age: AgeGroup): AgeGroup[] {
  return AGE_GROUPS.filter((minAge) => isAgeAppropriate(minAge, age));
}

/** Published categories and lessons for one child, with that child's progress laid over them. */
@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly children: ChildrenService,
  ) {}

  async listCategories(parentId: string, childId: string): Promise<CategoryDto[]> {
    const child = await this.children.findOwned(parentId, childId);
    const categories = await this.prisma.category.findMany({
      where: { isPublished: true },
      orderBy: { sortOrder: "asc" },
      include: {
        lessons: {
          where: { isPublished: true, minAgeGroup: { in: allowedAgeGroups(child.ageGroup) } },
          select: { progress: { where: { childId }, select: { status: true } } },
        },
      },
    });
    return categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      description: c.description,
      iconKey: c.iconKey,
      colorToken: c.colorToken,
      lessonCount: c.lessons.length,
      completedCount: c.lessons.filter((l) => l.progress[0]?.status === "COMPLETED").length,
    }));
  }

  async listLessons(
    parentId: string,
    childId: string,
    categorySlug: string,
  ): Promise<LessonSummaryDto[]> {
    const child = await this.children.findOwned(parentId, childId);
    const category = await this.prisma.category.findFirst({
      where: { slug: categorySlug, isPublished: true },
      select: { id: true },
    });
    if (!category)
      throw new NotFoundException({ message: "Category not found", code: "NOT_FOUND" });
    const lessons = await this.prisma.lesson.findMany({
      where: {
        categoryId: category.id,
        isPublished: true,
        minAgeGroup: { in: allowedAgeGroups(child.ageGroup) },
      },
      orderBy: { sortOrder: "asc" },
      include: { progress: { where: { childId }, select: { status: true, bestStars: true } } },
    });
    return lessons.map((l) => ({
      id: l.id,
      slug: l.slug,
      title: l.title,
      iconKey: l.iconKey,
      minAgeGroup: l.minAgeGroup,
      status: l.progress[0]?.status ?? "NOT_STARTED",
      bestStars: l.progress[0]?.bestStars ?? 0,
    }));
  }
}

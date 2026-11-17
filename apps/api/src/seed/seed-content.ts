import {
  parseActivityConfig,
  type SeedContent,
  seedContentSchema,
  validateContent,
} from "@littlesteps/shared";

import type { Prisma, PrismaClient } from "../generated/prisma/client";

export interface SeedSummary {
  categories: number;
  lessons: number;
  activities: number;
  questions: number;
  options: number;
}

/**
 * Puts learning content into the database. Safe to run again: every row is matched on its slug
 * or its position (upsert), so nothing is duplicated and edits to the content are applied.
 * Content that fails validation is refused before anything is written. Questions and options
 * that were removed from the content are deleted; categories, lessons and activities are never
 * deleted (children's progress refers to them) - retire them with `isPublished: false` instead.
 */
export async function seedContent(
  prisma: PrismaClient,
  content: SeedContent,
): Promise<SeedSummary> {
  const problems = validateContent(content);
  if (problems.length > 0) {
    throw new Error(`Content is not valid:\n- ${problems.join("\n- ")}`);
  }
  const data = seedContentSchema.parse(content);
  const summary: SeedSummary = {
    categories: 0,
    lessons: 0,
    activities: 0,
    questions: 0,
    options: 0,
  };

  await prisma.$transaction(
    async (tx) => {
      for (const category of data.categories) {
        const { lessons, ...categoryFields } = category;
        const savedCategory = await tx.category.upsert({
          where: { slug: category.slug },
          create: categoryFields,
          update: categoryFields,
        });
        summary.categories++;

        for (const lesson of lessons) {
          const { activities, ...lessonFields } = lesson;
          const savedLesson = await tx.lesson.upsert({
            where: { categoryId_slug: { categoryId: savedCategory.id, slug: lesson.slug } },
            create: { ...lessonFields, categoryId: savedCategory.id },
            update: lessonFields,
          });
          summary.lessons++;

          for (const activity of activities) {
            const { questions, config, ...rest } = activity;
            // Stored with the type's defaults filled in, exactly as the API will serve it.
            const activityFields = {
              ...rest,
              config: parseActivityConfig(activity.type, config) as Prisma.InputJsonObject,
            };
            const savedActivity = await tx.activity.upsert({
              where: {
                lessonId_sortOrder: { lessonId: savedLesson.id, sortOrder: activity.sortOrder },
              },
              create: { ...activityFields, lessonId: savedLesson.id },
              update: activityFields,
            });
            summary.activities++;

            await tx.question.deleteMany({
              where: {
                activityId: savedActivity.id,
                sortOrder: { notIn: questions.map((q) => q.sortOrder) },
              },
            });
            for (const question of questions) {
              const { options, ...questionFields } = question;
              const savedQuestion = await tx.question.upsert({
                where: {
                  activityId_sortOrder: {
                    activityId: savedActivity.id,
                    sortOrder: question.sortOrder,
                  },
                },
                create: { ...questionFields, activityId: savedActivity.id },
                update: questionFields,
              });
              summary.questions++;

              await tx.answerOption.deleteMany({
                where: {
                  questionId: savedQuestion.id,
                  sortOrder: { notIn: options.map((o) => o.sortOrder) },
                },
              });
              for (const option of options) {
                await tx.answerOption.upsert({
                  where: {
                    questionId_sortOrder: {
                      questionId: savedQuestion.id,
                      sortOrder: option.sortOrder,
                    },
                  },
                  create: { ...option, questionId: savedQuestion.id },
                  update: option,
                });
                summary.options++;
              }
            }
          }
        }
      }
    },
    { timeout: 120_000, maxWait: 10_000 },
  );
  return summary;
}

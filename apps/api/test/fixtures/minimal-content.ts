import type { PrismaClient } from "../../src/generated/prisma/client";

/**
 * A small but realistic slice of the alphabet category for tests that need content to exist
 * (content endpoints, attempts, progress, rewards). This is a TEST FIXTURE, not product data:
 * the real seed content arrives with TKT-036 onwards and will replace its use where tests
 * need the full catalogue.
 */
export async function seedMinimalContent(prisma: PrismaClient) {
  const category = await prisma.category.create({
    data: {
      slug: "alphabet",
      title: "Alphabet",
      description: "Letters and the things they start",
      iconKey: "icon.alphabet",
      colorToken: "alphabet",
      sortOrder: 0,
    },
  });

  const lesson = await prisma.lesson.create({
    data: {
      categoryId: category.id,
      slug: "letters-a-c",
      title: "Letters A to C",
      sortOrder: 0,
    },
  });

  const flashcards = await prisma.activity.create({
    data: {
      lessonId: lesson.id,
      type: "FLASHCARD",
      title: "Meet the letters",
      instruction: "Tap each card to hear the letter",
      sortOrder: 0,
      questions: {
        create: [
          ["A is for Apple", "img.apple"],
          ["B is for Ball", "img.ball"],
          ["C is for Cat", "img.cat"],
        ].map(([prompt, mediaKey], sortOrder) => ({ prompt, mediaKey, sortOrder })),
      },
    },
    include: { questions: { orderBy: { sortOrder: "asc" } } },
  });

  const quiz = await prisma.activity.create({
    data: {
      lessonId: lesson.id,
      type: "PICTURE_RECOGNITION",
      title: "Which one starts with A?",
      instruction: "Tap the apple",
      sortOrder: 1,
      questions: {
        create: [
          {
            prompt: "Find A",
            sortOrder: 0,
            options: {
              create: [
                { label: "Apple", mediaKey: "img.apple", isCorrect: true, sortOrder: 0 },
                { label: "Ball", mediaKey: "img.ball", sortOrder: 1 },
                { label: "Cat", mediaKey: "img.cat", sortOrder: 2 },
              ],
            },
          },
        ],
      },
    },
    include: { questions: { include: { options: { orderBy: { sortOrder: "asc" } } } } },
  });

  const firstLessonReward = await prisma.reward.create({
    data: {
      code: "first-lesson",
      title: "First lesson",
      description: "You finished your first lesson!",
      type: "BADGE",
      iconKey: "badge.first-lesson",
      ruleType: "FIRST_LESSON",
      sortOrder: 0,
    },
  });

  return { category, lesson, flashcards, quiz, firstLessonReward };
}

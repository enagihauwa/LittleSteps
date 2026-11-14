-- CreateEnum
CREATE TYPE "ActivityType" AS ENUM ('FLASHCARD', 'MULTIPLE_CHOICE', 'PICTURE_RECOGNITION', 'MATCHING', 'MEMORY', 'PUZZLE', 'SORTING', 'COUNTING');

-- CreateEnum
CREATE TYPE "ProgressStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "AttemptStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "RewardType" AS ENUM ('BADGE', 'MILESTONE');

-- CreateEnum
CREATE TYPE "RewardRule" AS ENUM ('FIRST_LESSON', 'LESSONS_COMPLETED', 'CATEGORY_COMPLETED', 'ALL_CATEGORIES_TRIED', 'PERFECT_ACTIVITY');

-- CreateTable
CREATE TABLE "Category" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "description" VARCHAR(300),
    "iconKey" VARCHAR(60) NOT NULL,
    "colorToken" VARCHAR(40) NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lesson" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "categoryId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "iconKey" VARCHAR(60),
    "minAgeGroup" "AgeGroup" NOT NULL DEFAULT 'AGE_2',
    "sortOrder" INTEGER NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Lesson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Activity" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "lessonId" UUID NOT NULL,
    "type" "ActivityType" NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "instruction" VARCHAR(200),
    "audioKey" VARCHAR(80),
    "config" JSONB NOT NULL DEFAULT '{}',
    "sortOrder" INTEGER NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Question" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "activityId" UUID NOT NULL,
    "prompt" VARCHAR(200),
    "audioKey" VARCHAR(80),
    "mediaKey" VARCHAR(80),
    "sortOrder" INTEGER NOT NULL,

    CONSTRAINT "Question_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnswerOption" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "questionId" UUID NOT NULL,
    "label" VARCHAR(80),
    "mediaKey" VARCHAR(80),
    "audioKey" VARCHAR(80),
    "isCorrect" BOOLEAN NOT NULL DEFAULT false,
    "matchGroup" VARCHAR(40),
    "sortOrder" INTEGER NOT NULL,

    CONSTRAINT "AnswerOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Progress" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "childId" UUID NOT NULL,
    "lessonId" UUID NOT NULL,
    "status" "ProgressStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "bestStars" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TIMESTAMPTZ(3),
    "lastPlayedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityAttempt" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "childId" UUID NOT NULL,
    "activityId" UUID NOT NULL,
    "lessonId" UUID NOT NULL,
    "status" "AttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "stars" INTEGER NOT NULL DEFAULT 0,
    "correctCount" INTEGER NOT NULL DEFAULT 0,
    "totalQuestions" INTEGER NOT NULL DEFAULT 0,
    "hintsUsed" INTEGER NOT NULL DEFAULT 0,
    "retries" INTEGER NOT NULL DEFAULT 0,
    "answers" JSONB,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "ActivityAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reward" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "description" VARCHAR(200) NOT NULL,
    "type" "RewardType" NOT NULL,
    "iconKey" VARCHAR(60) NOT NULL,
    "ruleType" "RewardRule" NOT NULL,
    "ruleParams" JSONB NOT NULL DEFAULT '{}',
    "sortOrder" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Reward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChildReward" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "childId" UUID NOT NULL,
    "rewardId" UUID NOT NULL,
    "attemptId" UUID,
    "awardedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChildReward_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

-- CreateIndex
CREATE INDEX "Category_isPublished_sortOrder_idx" ON "Category"("isPublished", "sortOrder");

-- CreateIndex
CREATE INDEX "Lesson_categoryId_isPublished_idx" ON "Lesson"("categoryId", "isPublished");

-- CreateIndex
CREATE UNIQUE INDEX "Lesson_categoryId_slug_key" ON "Lesson"("categoryId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "Lesson_categoryId_sortOrder_key" ON "Lesson"("categoryId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Activity_lessonId_sortOrder_key" ON "Activity"("lessonId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Activity_id_lessonId_key" ON "Activity"("id", "lessonId");

-- CreateIndex
CREATE UNIQUE INDEX "Question_activityId_sortOrder_key" ON "Question"("activityId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "AnswerOption_questionId_sortOrder_key" ON "AnswerOption"("questionId", "sortOrder");

-- CreateIndex
CREATE INDEX "Progress_childId_status_idx" ON "Progress"("childId", "status");

-- CreateIndex
CREATE INDEX "Progress_lessonId_idx" ON "Progress"("lessonId");

-- CreateIndex
CREATE UNIQUE INDEX "Progress_childId_lessonId_key" ON "Progress"("childId", "lessonId");

-- CreateIndex
CREATE INDEX "ActivityAttempt_childId_startedAt_idx" ON "ActivityAttempt"("childId", "startedAt" DESC);

-- CreateIndex
CREATE INDEX "ActivityAttempt_childId_lessonId_idx" ON "ActivityAttempt"("childId", "lessonId");

-- CreateIndex
CREATE INDEX "ActivityAttempt_activityId_idx" ON "ActivityAttempt"("activityId");

-- CreateIndex
CREATE UNIQUE INDEX "Reward_code_key" ON "Reward"("code");

-- CreateIndex
CREATE INDEX "ChildReward_childId_awardedAt_idx" ON "ChildReward"("childId", "awardedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChildReward_childId_rewardId_key" ON "ChildReward"("childId", "rewardId");

-- AddForeignKey
ALTER TABLE "Lesson" ADD CONSTRAINT "Lesson_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnswerOption" ADD CONSTRAINT "AnswerOption_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Progress" ADD CONSTRAINT "Progress_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Progress" ADD CONSTRAINT "Progress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityAttempt" ADD CONSTRAINT "ActivityAttempt_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityAttempt" ADD CONSTRAINT "ActivityAttempt_activityId_lessonId_fkey" FOREIGN KEY ("activityId", "lessonId") REFERENCES "Activity"("id", "lessonId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChildReward" ADD CONSTRAINT "ChildReward_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChildReward" ADD CONSTRAINT "ChildReward_rewardId_fkey" FOREIGN KEY ("rewardId") REFERENCES "Reward"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Constraints Prisma's schema language cannot express (see docs/DATABASE_DESIGN.md).

-- Slugs and codes are stable lower-case kebab-case identifiers.
ALTER TABLE "Category" ADD CONSTRAINT "Category_slug_format_check"
    CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "Lesson" ADD CONSTRAINT "Lesson_slug_format_check"
    CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "Reward" ADD CONSTRAINT "Reward_code_format_check"
    CHECK ("code" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- Ordering values are never negative.
ALTER TABLE "Category" ADD CONSTRAINT "Category_sortOrder_check" CHECK ("sortOrder" >= 0);
ALTER TABLE "Lesson" ADD CONSTRAINT "Lesson_sortOrder_check" CHECK ("sortOrder" >= 0);
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_sortOrder_check" CHECK ("sortOrder" >= 0);
ALTER TABLE "Question" ADD CONSTRAINT "Question_sortOrder_check" CHECK ("sortOrder" >= 0);
ALTER TABLE "AnswerOption" ADD CONSTRAINT "AnswerOption_sortOrder_check" CHECK ("sortOrder" >= 0);
ALTER TABLE "Reward" ADD CONSTRAINT "Reward_sortOrder_check" CHECK ("sortOrder" >= 0);

-- Stars are 0..3. A completed lesson always records when it was completed.
ALTER TABLE "Progress" ADD CONSTRAINT "Progress_bestStars_range_check"
    CHECK ("bestStars" BETWEEN 0 AND 3);
ALTER TABLE "Progress" ADD CONSTRAINT "Progress_completed_has_timestamp_check"
    CHECK ("status" <> 'COMPLETED' OR "completedAt" IS NOT NULL);

ALTER TABLE "ActivityAttempt" ADD CONSTRAINT "ActivityAttempt_stars_range_check"
    CHECK ("stars" BETWEEN 0 AND 3);
ALTER TABLE "ActivityAttempt" ADD CONSTRAINT "ActivityAttempt_counts_check"
    CHECK ("correctCount" >= 0 AND "totalQuestions" >= 0 AND "hintsUsed" >= 0 AND "retries" >= 0
           AND "correctCount" <= "totalQuestions");
ALTER TABLE "ActivityAttempt" ADD CONSTRAINT "ActivityAttempt_completed_has_timestamp_check"
    CHECK ("status" <> 'COMPLETED' OR "completedAt" IS NOT NULL);

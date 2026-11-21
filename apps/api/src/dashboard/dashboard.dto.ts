import { ACTIVITY_TYPES, type ActivityType, LIMITS } from "@littlesteps/shared";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, Max, Min } from "class-validator";

export class LessonCountsDto {
  @ApiProperty({ description: "Lessons the child has completed (of those suited to their age)." })
  completed!: number;

  @ApiProperty({ description: "Published lessons suited to the child's age group." })
  total!: number;
}

export class CategorySummaryDto {
  @ApiProperty({ example: "alphabet" })
  slug!: string;

  @ApiProperty({ example: "Alphabet" })
  title!: string;

  @ApiProperty({ description: "Lessons in this category suited to the child's age group." })
  lessonCount!: number;

  @ApiProperty()
  completedCount!: number;

  @ApiProperty({ description: "Total of the best stars of this category's lessons." })
  stars!: number;

  @ApiProperty({
    description: "True once the child has finished at least one activity in this category.",
  })
  explored!: boolean;
}

export class RewardCountsDto {
  @ApiProperty({ description: "Badges this child has earned." })
  earned!: number;

  @ApiProperty({ description: "Badges on the shelf (active ones, plus any earned)." })
  total!: number;
}

export class CompletedLessonDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ example: "alphabet" })
  categorySlug!: string;

  @ApiProperty()
  categoryTitle!: string;

  @ApiProperty({ minimum: 0, maximum: 3 })
  bestStars!: number;

  @ApiProperty({ format: "date-time" })
  completedAt!: Date;
}

/** One child's progress at a glance, for the parent's dashboard. */
export class DashboardSummaryDto {
  @ApiProperty({
    description:
      "Total of the best stars of every lesson (the same stars the child's lesson tiles show).",
  })
  totalStars!: number;

  @ApiProperty({ type: LessonCountsDto })
  lessons!: LessonCountsDto;

  @ApiProperty({ type: [CategorySummaryDto], description: "Every published category, in order." })
  categories!: CategorySummaryDto[];

  @ApiProperty({ description: "How many categories have been explored." })
  categoriesExplored!: number;

  @ApiProperty({ type: RewardCountsDto })
  rewards!: RewardCountsDto;

  @ApiProperty({
    format: "date-time",
    nullable: true,
    type: String,
    description: "When the child last finished an activity, or null if they have not played.",
  })
  lastPlayedAt!: Date | null;

  @ApiProperty({ type: [CompletedLessonDto], description: "Completed lessons, newest first." })
  completedLessons!: CompletedLessonDto[];
}

/** `?page=1&pageSize=20` for the history list. */
export class HistoryQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "page must be a whole number" })
  @Min(1, { message: "page starts at 1" })
  page: number = 1;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: LIMITS.PAGE_SIZE_MAX,
    default: LIMITS.PAGE_SIZE_DEFAULT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "pageSize must be a whole number" })
  @Min(1, { message: "pageSize must be at least 1" })
  @Max(LIMITS.PAGE_SIZE_MAX, { message: `pageSize is at most ${LIMITS.PAGE_SIZE_MAX}` })
  pageSize: number = LIMITS.PAGE_SIZE_DEFAULT;
}

export class HistoryActivityDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ enum: ACTIVITY_TYPES })
  type!: ActivityType;
}

export class HistoryItemDto {
  @ApiProperty({ format: "uuid" })
  attemptId!: string;

  @ApiProperty({ format: "date-time", description: "When the activity was finished." })
  completedAt!: Date;

  @ApiProperty({ minimum: 1, maximum: 3 })
  stars!: number;

  @ApiProperty()
  hintsUsed!: number;

  @ApiProperty({ description: "Wrong tries." })
  retries!: number;

  @ApiProperty({ type: HistoryActivityDto })
  activity!: HistoryActivityDto;

  @ApiProperty({ example: "Letters A to C" })
  lessonTitle!: string;

  @ApiProperty({ example: "alphabet" })
  categorySlug!: string;

  @ApiProperty({ example: "Alphabet" })
  categoryTitle!: string;
}

export class HistoryPageDto {
  @ApiProperty({ type: [HistoryItemDto], description: "Newest first." })
  items!: HistoryItemDto[];

  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;

  @ApiProperty({ description: "All finished activities of this child." })
  total!: number;
}

export class PracticeSuggestionDto {
  @ApiProperty({ enum: ["PLAY_AGAIN", "FINISH_LESSON", "TRY_CATEGORY"] })
  kind!: "PLAY_AGAIN" | "FINISH_LESSON" | "TRY_CATEGORY";

  @ApiProperty({ example: "alphabet" })
  categorySlug!: string;

  @ApiProperty()
  categoryTitle!: string;

  @ApiProperty({ format: "uuid", nullable: true, type: String })
  lessonId!: string | null;

  @ApiProperty({ nullable: true, type: String })
  lessonTitle!: string | null;

  @ApiProperty({ description: "Neutral words for a parent." })
  reason!: string;

  @ApiProperty({
    type: "object",
    additionalProperties: { type: "number" },
    description: "The counts the idea is based on, so it can be checked.",
  })
  basedOn!: Record<string, number>;
}

export class PracticeDto {
  @ApiProperty({ description: "Always present: these ideas are not an assessment." })
  disclaimer!: string;

  @ApiProperty({
    type: [PracticeSuggestionDto],
    description: "Empty while there is too little play to suggest anything.",
  })
  suggestions!: PracticeSuggestionDto[];
}

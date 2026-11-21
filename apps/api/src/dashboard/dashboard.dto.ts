import { ApiProperty } from "@nestjs/swagger";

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

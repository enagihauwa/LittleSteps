import { ApiProperty } from "@nestjs/swagger";

const STATUSES = ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"] as const;
type Status = (typeof STATUSES)[number];

/** A child's progress in one lesson, as shown with a finished attempt. */
export class LessonProgressDto {
  @ApiProperty({ format: "uuid" })
  lessonId!: string;

  @ApiProperty({ enum: STATUSES })
  status!: Status;

  @ApiProperty({ minimum: 0, maximum: 3, description: "Best stars so far; never goes down." })
  bestStars!: number;
}

export class ProgressLessonDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ enum: STATUSES })
  status!: Status;

  @ApiProperty({ minimum: 0, maximum: 3 })
  bestStars!: number;

  @ApiProperty({ format: "date-time", nullable: true, type: String })
  completedAt!: Date | null;

  @ApiProperty({ format: "date-time", nullable: true, type: String })
  lastPlayedAt!: Date | null;
}

export class ProgressCategoryDto {
  @ApiProperty()
  slug!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ description: "Lessons suited to the child's age group." })
  lessonCount!: number;

  @ApiProperty()
  completedCount!: number;

  @ApiProperty({ description: "Total of the best stars of the lessons." })
  stars!: number;

  @ApiProperty({ type: [ProgressLessonDto] })
  lessons!: ProgressLessonDto[];
}

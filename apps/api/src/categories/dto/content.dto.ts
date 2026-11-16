import { AGE_GROUPS, type AgeGroup } from "@littlesteps/shared";
import { ApiProperty } from "@nestjs/swagger";

import type { ActivityType, ProgressStatus } from "../../generated/prisma/client";

export class CategoryDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ example: "alphabet" })
  slug!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty({ description: "Key of the category icon in the web asset manifest." })
  iconKey!: string;

  @ApiProperty({ description: "Design-token name of the category colour." })
  colorToken!: string;

  @ApiProperty({ description: "Published lessons suited to this child's age group." })
  lessonCount!: number;

  @ApiProperty({ description: "How many of those lessons this child has completed." })
  completedCount!: number;
}

export class LessonSummaryDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true, type: String })
  iconKey!: string | null;

  @ApiProperty({ enum: AGE_GROUPS })
  minAgeGroup!: AgeGroup;

  @ApiProperty({ enum: ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"] })
  status!: ProgressStatus;

  @ApiProperty({ minimum: 0, maximum: 3, description: "Best stars so far (0 when not played)." })
  bestStars!: number;
}

export class ActivitySummaryDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  type!: ActivityType;

  @ApiProperty()
  title!: string;
}

export class LessonDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true, type: String })
  iconKey!: string | null;

  @ApiProperty({ enum: AGE_GROUPS })
  minAgeGroup!: AgeGroup;

  @ApiProperty({ type: [ActivitySummaryDto], description: "Published activities in order." })
  activities!: ActivitySummaryDto[];
}

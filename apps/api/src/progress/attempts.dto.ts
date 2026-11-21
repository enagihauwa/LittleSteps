import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from "class-validator";

import { RewardDto } from "../rewards/rewards.dto";
import { LessonProgressDto } from "./progress.dto";

/** The most wrong tries or hints a request may claim: far above anything a child can do. */
export const MAX_COUNT = 1000;
/** The most per-question entries (an activity never has this many questions). */
export const MAX_ANSWERS = 100;

export class StartAttemptDto {
  @ApiProperty({ format: "uuid", description: "A published activity suited to the child's age." })
  @IsUUID(undefined, { message: "Choose an activity" })
  activityId!: string;
}

export class AnswerOutcomeDto {
  @ApiProperty({ format: "uuid", description: "A question of this attempt's activity." })
  @IsUUID(undefined, { message: "Each answer needs a question" })
  questionId!: string;

  @ApiProperty({ minimum: 0, maximum: MAX_COUNT, description: "Wrong tries at this question." })
  @IsInt({ message: "misses must be a whole number" })
  @Min(0, { message: "misses cannot be negative" })
  @Max(MAX_COUNT, { message: "misses is too large" })
  misses!: number;
}

/** What the client reports when an activity is finished. Stars are never accepted from it. */
export class CompleteAttemptDto {
  @ApiProperty({ minimum: 0, maximum: MAX_COUNT, description: "Hints the child was shown." })
  @IsInt({ message: "hintsUsed must be a whole number" })
  @Min(0, { message: "hintsUsed cannot be negative" })
  @Max(MAX_COUNT, { message: "hintsUsed is too large" })
  hintsUsed!: number;

  @ApiProperty({ minimum: 0, maximum: MAX_COUNT, description: "All wrong tries in the activity." })
  @IsInt({ message: "retries must be a whole number" })
  @Min(0, { message: "retries cannot be negative" })
  @Max(MAX_COUNT, { message: "retries is too large" })
  retries!: number;

  @ApiPropertyOptional({
    type: [AnswerOutcomeDto],
    description:
      "Optional wrong tries for each question. Every question must belong to the activity, none may repeat, and the misses must add up to `retries`.",
  })
  @IsOptional()
  @IsArray({ message: "answers must be a list" })
  @ArrayMaxSize(MAX_ANSWERS, { message: "Too many answers" })
  @ValidateNested({ each: true })
  @Type(() => AnswerOutcomeDto)
  answers?: AnswerOutcomeDto[];
}

export class AttemptStartedDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ format: "uuid" })
  activityId!: string;

  @ApiProperty({ format: "uuid" })
  lessonId!: string;

  @ApiProperty({ enum: ["IN_PROGRESS"] })
  status!: "IN_PROGRESS";

  @ApiProperty({ example: 4, description: "How many questions the activity has." })
  totalQuestions!: number;

  @ApiProperty({ format: "date-time" })
  startedAt!: Date;

  @ApiProperty({
    format: "date-time",
    description: "After this the attempt is abandoned and cannot be completed.",
  })
  expiresAt!: Date;
}

export class AttemptResultDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ format: "uuid" })
  activityId!: string;

  @ApiProperty({ format: "uuid" })
  lessonId!: string;

  @ApiProperty({ enum: ["COMPLETED"] })
  status!: "COMPLETED";

  @ApiProperty({ minimum: 1, maximum: 3, description: "Worked out by the server." })
  stars!: number;

  @ApiProperty({ description: "Questions right at the first try." })
  correctCount!: number;

  @ApiProperty()
  totalQuestions!: number;

  @ApiProperty()
  hintsUsed!: number;

  @ApiProperty()
  retries!: number;

  @ApiProperty({ format: "date-time" })
  completedAt!: Date;

  @ApiProperty({
    type: LessonProgressDto,
    description: "The child's progress in the lesson, after this attempt.",
  })
  lessonProgress!: LessonProgressDto;

  @ApiProperty({
    type: [RewardDto],
    description:
      "Rewards this attempt earned, for a celebration. The same list however often the attempt is completed.",
  })
  newRewards!: RewardDto[];
}

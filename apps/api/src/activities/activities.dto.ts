import { ApiProperty } from "@nestjs/swagger";

import type { ActivityType } from "../generated/prisma/client";

export class AnswerOptionDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({
    nullable: true,
    type: String,
    description: "Words for the option (always present when there is a picture).",
  })
  label!: string | null;

  @ApiProperty({
    nullable: true,
    type: String,
    description: "Picture key in the web asset manifest.",
  })
  mediaKey!: string | null;

  @ApiProperty({ nullable: true, type: String })
  audioKey!: string | null;

  @ApiProperty({
    description:
      "Whether this is a right answer. Sent so games can answer instantly (ADR-007); stars are still worked out by the server.",
  })
  isCorrect!: boolean;

  @ApiProperty({
    nullable: true,
    type: String,
    description: "Pairs items for matching and sorting.",
  })
  matchGroup!: string | null;
}

export class QuestionDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ nullable: true, type: String })
  prompt!: string | null;

  @ApiProperty({ nullable: true, type: String })
  audioKey!: string | null;

  @ApiProperty({ nullable: true, type: String })
  mediaKey!: string | null;

  @ApiProperty({ type: [AnswerOptionDto], description: "In order." })
  options!: AnswerOptionDto[];
}

export class ActivityDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ format: "uuid" })
  lessonId!: string;

  @ApiProperty()
  type!: ActivityType;

  @ApiProperty()
  title!: string;

  @ApiProperty({
    nullable: true,
    type: String,
    description: "Written form of the spoken instruction.",
  })
  instruction!: string | null;

  @ApiProperty({ nullable: true, type: String })
  audioKey!: string | null;

  @ApiProperty({
    type: "object",
    additionalProperties: true,
    description:
      "Settings for this activity type, validated and with defaults filled in (docs/CONTENT_GUIDE.md).",
  })
  config!: Record<string, unknown>;

  @ApiProperty({ type: [QuestionDto], description: "In order." })
  questions!: QuestionDto[];
}

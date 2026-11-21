import { ApiProperty } from "@nestjs/swagger";

/** A reward as a child sees it: only words and a picture key. */
export class RewardDto {
  @ApiProperty({ example: "first-lesson" })
  code!: string;

  @ApiProperty({ example: "First lesson!" })
  title!: string;

  @ApiProperty({ example: "You finished your very first lesson." })
  description!: string;

  @ApiProperty({ enum: ["BADGE", "MILESTONE"] })
  type!: "BADGE" | "MILESTONE";

  @ApiProperty({ example: "seedling", description: "Names the picture the app shows." })
  iconKey!: string;
}

/** One place on the child's reward shelf: a reward, and when they earned it (null if not yet). */
export class ShelfRewardDto extends RewardDto {
  @ApiProperty({
    format: "date-time",
    nullable: true,
    type: String,
    description: "When this child earned it, or null while it is still to be found.",
  })
  earnedAt!: Date | null;
}

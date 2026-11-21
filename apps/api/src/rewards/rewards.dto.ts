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

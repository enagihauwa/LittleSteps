import { AGE_GROUPS, type AgeGroup, AVATAR_KEYS, LIMITS } from "@littlesteps/shared";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional, IsString, Length } from "class-validator";

import { Trimmed } from "../../common/validation/decorators";

const NICKNAME_MESSAGE = `Enter a nickname (up to ${LIMITS.NICKNAME_MAX} characters)`;

/** A child as the API shows them: only a nickname, an age group and an avatar. */
export class ChildDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ example: "Mia", maxLength: LIMITS.NICKNAME_MAX })
  nickname!: string;

  @ApiProperty({ enum: AGE_GROUPS })
  ageGroup!: AgeGroup;

  @ApiProperty({ enum: AVATAR_KEYS })
  avatarKey!: string;

  @ApiProperty({ format: "date-time" })
  createdAt!: Date;
}

export class CreateChildDto {
  @ApiProperty({ example: "Mia", maxLength: LIMITS.NICKNAME_MAX })
  @Trimmed()
  @Length(LIMITS.NICKNAME_MIN, LIMITS.NICKNAME_MAX, { message: NICKNAME_MESSAGE })
  @IsString({ message: NICKNAME_MESSAGE })
  nickname!: string;

  @ApiProperty({ enum: AGE_GROUPS })
  @IsIn(AGE_GROUPS, { message: "Choose an age group" })
  ageGroup!: AgeGroup;

  @ApiProperty({ enum: AVATAR_KEYS })
  @IsIn(AVATAR_KEYS, { message: "Choose an avatar" })
  avatarKey!: string;
}

export class UpdateChildDto {
  @ApiPropertyOptional({ example: "Mia", maxLength: LIMITS.NICKNAME_MAX })
  @IsOptional()
  @Trimmed()
  @Length(LIMITS.NICKNAME_MIN, LIMITS.NICKNAME_MAX, { message: NICKNAME_MESSAGE })
  @IsString({ message: NICKNAME_MESSAGE })
  nickname?: string;

  @ApiPropertyOptional({ enum: AGE_GROUPS })
  @IsOptional()
  @IsIn(AGE_GROUPS, { message: "Choose an age group" })
  ageGroup?: AgeGroup;

  @ApiPropertyOptional({ enum: AVATAR_KEYS })
  @IsOptional()
  @IsIn(AVATAR_KEYS, { message: "Choose an avatar" })
  avatarKey?: string;
}

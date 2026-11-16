import { LIMITS } from "@littlesteps/shared";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, IsOptional, IsString, Length, Max, Min, ValidateIf } from "class-validator";

import { IsNotWeakPassword, Trimmed } from "../../common/validation/decorators";

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: "Ada", maxLength: LIMITS.DISPLAY_NAME_MAX })
  @IsOptional()
  @Trimmed()
  @Length(LIMITS.DISPLAY_NAME_MIN, LIMITS.DISPLAY_NAME_MAX, {
    message: `Enter your name (up to ${LIMITS.DISPLAY_NAME_MAX} characters)`,
  })
  @IsString({ message: "Enter your name" })
  displayName?: string;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: LIMITS.BREAK_REMINDER_MIN_MINUTES,
    maximum: LIMITS.BREAK_REMINDER_MAX_MINUTES,
    description: "Minutes before a calm break reminder, or null to turn it off.",
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Max(LIMITS.BREAK_REMINDER_MAX_MINUTES, { message: "Choose 120 minutes or fewer" })
  @Min(LIMITS.BREAK_REMINDER_MIN_MINUTES, { message: "Choose 5 minutes or more" })
  @IsInt({ message: "Choose a whole number of minutes" })
  breakReminderMinutes?: number | null;
}

export class ChangePasswordDto {
  @ApiProperty({ format: "password", maxLength: LIMITS.PASSWORD_MAX })
  @Length(1, LIMITS.PASSWORD_MAX, { message: "Enter your current password" })
  @IsString({ message: "Enter your current password" })
  currentPassword!: string;

  @ApiProperty({
    format: "password",
    minLength: LIMITS.PASSWORD_MIN,
    maxLength: LIMITS.PASSWORD_MAX,
  })
  @IsNotWeakPassword()
  @Length(LIMITS.PASSWORD_MIN, LIMITS.PASSWORD_MAX, {
    message: `Use between ${LIMITS.PASSWORD_MIN} and ${LIMITS.PASSWORD_MAX} characters`,
  })
  @IsString({ message: `Use at least ${LIMITS.PASSWORD_MIN} characters` })
  newPassword!: string;
}

export class DeleteAccountDto {
  @ApiProperty({ format: "password", description: "The current password, to confirm." })
  @Length(1, LIMITS.PASSWORD_MAX, { message: "Enter your password to confirm" })
  @IsString({ message: "Enter your password to confirm" })
  password!: string;
}

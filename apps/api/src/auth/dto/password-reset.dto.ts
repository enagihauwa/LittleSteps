import { LIMITS } from "@littlesteps/shared";
import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsString, Length, MaxLength } from "class-validator";

import { IsNotWeakPassword, NormalisedEmail } from "../../common/validation/decorators";

export class RequestPasswordResetDto {
  @ApiProperty({ example: "ada@example.com" })
  @NormalisedEmail()
  @MaxLength(LIMITS.EMAIL_MAX, { message: "Enter your email address" })
  @IsEmail({}, { message: "Enter your email address" })
  email!: string;
}

export class ConfirmPasswordResetDto {
  @ApiProperty({ description: "The token from the emailed link." })
  @Length(20, 200, { message: "This reset link is not valid" })
  @IsString({ message: "This reset link is not valid" })
  token!: string;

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

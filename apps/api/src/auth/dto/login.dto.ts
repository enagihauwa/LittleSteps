import { LIMITS } from "@littlesteps/shared";
import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsEmail, IsString, Length, MaxLength } from "class-validator";

export class LoginDto {
  @ApiProperty({ example: "ada@example.com", description: "Case does not matter." })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @MaxLength(LIMITS.EMAIL_MAX, { message: "Enter your email address" })
  @IsEmail({}, { message: "Enter your email address" })
  email!: string;

  /**
   * Only the length is checked here, never the strength rules: an old account with a weaker
   * password must still be able to log in. A wrong password is a 401, not a 400.
   */
  @ApiProperty({ format: "password", maxLength: LIMITS.PASSWORD_MAX })
  @Length(1, LIMITS.PASSWORD_MAX, { message: "Enter your password" })
  @IsString({ message: "Enter your password" })
  password!: string;
}

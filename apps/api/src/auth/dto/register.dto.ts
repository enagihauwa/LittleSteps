import { LIMITS, passwordWeakness } from "@littlesteps/shared";
import { ApiProperty } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  Equals,
  IsDefined,
  IsEmail,
  IsString,
  Length,
  MaxLength,
  registerDecorator,
  ValidateNested,
  type ValidationArguments,
} from "class-validator";

/** Lower-cases and trims text input; anything that is not text is left for the validators to reject. */
const trimmed = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value));
const normalisedEmail = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  );

/**
 * Rejects common passwords, predictable patterns and passwords built from the parent's own
 * email or name. The rules live in @littlesteps/shared so the web form gives the same feedback.
 */
function IsNotWeakPassword() {
  return (target: object, propertyName: string) => {
    registerDecorator({
      name: "isNotWeakPassword",
      target: target.constructor,
      propertyName,
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          if (typeof value !== "string") return false;
          const { email, displayName } = args.object as { email?: unknown; displayName?: unknown };
          return (
            passwordWeakness(value, {
              ...(typeof email === "string" ? { email } : {}),
              ...(typeof displayName === "string" ? { displayName } : {}),
            }) === null
          );
        },
        defaultMessage(args: ValidationArguments) {
          const { email, displayName } = args.object as { email?: unknown; displayName?: unknown };
          return (
            passwordWeakness(String(args.value), {
              ...(typeof email === "string" ? { email } : {}),
              ...(typeof displayName === "string" ? { displayName } : {}),
            }) ?? "Choose a password that is harder to guess."
          );
        },
      },
    });
  };
}

export class ConsentDto {
  @ApiProperty({
    example: "2026-11-01",
    description: "Version of the privacy notice the parent saw.",
  })
  @trimmed()
  @Length(1, 20, { message: "Privacy notice version is required" })
  @IsString({ message: "Privacy notice version is required" })
  privacyNoticeVersion!: string;

  @ApiProperty({ example: "2026-11-01", description: "Version of the terms the parent accepted." })
  @trimmed()
  @Length(1, 20, { message: "Terms version is required" })
  @IsString({ message: "Terms version is required" })
  termsVersion!: string;

  @ApiProperty({
    enum: [true],
    description:
      "Must be true: the parent confirms they are the parent or guardian of the children.",
  })
  @Equals(true, { message: "You must confirm you are the child's parent or guardian" })
  parentalConsent!: true;
}

export class RegisterDto {
  @ApiProperty({
    example: "ada@example.com",
    maxLength: LIMITS.EMAIL_MAX,
    description: "Trimmed and lower-cased before it is stored.",
  })
  @normalisedEmail()
  // class-validator runs decorators bottom-up and stops at the first failure (stopAtFirstError),
  // so the most basic check (is it an email at all?) goes last and gives the message for a
  // missing or wrong-type value.
  @MaxLength(LIMITS.EMAIL_MAX, { message: "That email address is too long" })
  @IsEmail({}, { message: "Enter a valid email address, like name@example.com" })
  email!: string;

  @ApiProperty({
    minLength: LIMITS.PASSWORD_MIN,
    maxLength: LIMITS.PASSWORD_MAX,
    format: "password",
    description:
      "10 to 128 characters. Common passwords, repeated or sequential characters, and passwords built from the email or name are rejected. Never returned or logged.",
  })
  @IsNotWeakPassword()
  @Length(LIMITS.PASSWORD_MIN, LIMITS.PASSWORD_MAX, {
    message: `Use between ${LIMITS.PASSWORD_MIN} and ${LIMITS.PASSWORD_MAX} characters`,
  })
  @IsString({ message: `Use at least ${LIMITS.PASSWORD_MIN} characters` })
  password!: string;

  @ApiProperty({
    example: "Ada",
    minLength: LIMITS.DISPLAY_NAME_MIN,
    maxLength: LIMITS.DISPLAY_NAME_MAX,
  })
  @trimmed()
  @Length(LIMITS.DISPLAY_NAME_MIN, LIMITS.DISPLAY_NAME_MAX, {
    message: `Enter your name (up to ${LIMITS.DISPLAY_NAME_MAX} characters)`,
  })
  @IsString({ message: "Enter your name" })
  displayName!: string;

  @ApiProperty({
    type: ConsentDto,
    description:
      "The parent's consent. Validated now; stored as consent records in a later ticket (TKT-027).",
  })
  @IsDefined({ message: "Consent is required" })
  @ValidateNested()
  @Type(() => ConsentDto)
  consent!: ConsentDto;
}

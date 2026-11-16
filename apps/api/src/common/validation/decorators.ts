import { passwordWeakness } from "@littlesteps/shared";
import { Transform } from "class-transformer";
import { registerDecorator, type ValidationArguments } from "class-validator";

/** Trims text input. Anything that is not text is left for the validators to reject. */
export const Trimmed = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value));

/** Trims and lower-cases an email, so `Ada@Example.com ` and `ada@example.com` are one account. */
export const NormalisedEmail = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  );

function weakness(args: ValidationArguments): string | null {
  const { email, displayName } = args.object as { email?: unknown; displayName?: unknown };
  return passwordWeakness(String(args.value), {
    ...(typeof email === "string" ? { email } : {}),
    ...(typeof displayName === "string" ? { displayName } : {}),
  });
}

/**
 * Rejects common passwords and predictable patterns, and (when the same object has `email` or
 * `displayName`) passwords built from them. The rules live in @littlesteps/shared so the web form
 * gives the same feedback.
 */
export function IsNotWeakPassword() {
  return (target: object, propertyName: string) => {
    registerDecorator({
      name: "isNotWeakPassword",
      target: target.constructor,
      propertyName,
      validator: {
        validate: (value: unknown, args: ValidationArguments) =>
          typeof value === "string" && weakness(args) === null,
        defaultMessage: (args: ValidationArguments) =>
          weakness(args) ?? "Choose a password that is harder to guess.",
      },
    });
  };
}

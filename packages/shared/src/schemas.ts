import { z } from "zod";

import { AVATAR_KEYS, LIMITS } from "./constants";
import { AGE_GROUPS } from "./enums";
import { passwordWeakness } from "./passwords";

/** Trimmed, lower-cased email; the API stores it in this normalised form. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(LIMITS.EMAIL_MAX, "That email address is too long")
  .pipe(z.email("Enter a valid email address, like name@example.com"));

/** Length rules only; the API additionally rejects very common passwords. */
export const passwordSchema = z
  .string()
  .min(LIMITS.PASSWORD_MIN, `Use at least ${LIMITS.PASSWORD_MIN} characters`)
  .max(LIMITS.PASSWORD_MAX, `Use ${LIMITS.PASSWORD_MAX} characters or fewer`);

export const displayNameSchema = z
  .string()
  .trim()
  .min(LIMITS.DISPLAY_NAME_MIN, "Enter your name")
  .max(LIMITS.DISPLAY_NAME_MAX, `Use ${LIMITS.DISPLAY_NAME_MAX} characters or fewer`);

/** Child nickname: the only name we collect for a child. */
export const nicknameSchema = z
  .string()
  .trim()
  .min(LIMITS.NICKNAME_MIN, "Enter a nickname")
  .max(LIMITS.NICKNAME_MAX, `Use ${LIMITS.NICKNAME_MAX} characters or fewer`);

export const ageGroupSchema = z.enum(AGE_GROUPS, { error: "Choose an age group" });
export const avatarKeySchema = z.enum(AVATAR_KEYS, { error: "Choose an avatar" });

/** Fields a parent may set when creating or editing a child profile. */
export const childInputSchema = z.object({
  nickname: nicknameSchema,
  ageGroup: ageGroupSchema,
  avatarKey: avatarKeySchema,
});
export type ChildInput = z.infer<typeof childInputSchema>;

export const breakReminderMinutesSchema = z
  .number()
  .int()
  .min(LIMITS.BREAK_REMINDER_MIN_MINUTES)
  .max(LIMITS.BREAK_REMINDER_MAX_MINUTES)
  .nullable();

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(LIMITS.PAGE_SIZE_MAX)
    .default(LIMITS.PAGE_SIZE_DEFAULT),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/**
 * What a parent agrees to when registering. Only the shape is checked here; whether the versions
 * are the CURRENT policy versions is checked when consent is stored (TKT-027).
 */
export const consentInputSchema = z.object({
  privacyNoticeVersion: z.string().trim().min(1, "Privacy notice version is required").max(20),
  termsVersion: z.string().trim().min(1, "Terms version is required").max(20),
  parentalConsent: z.literal(true, {
    error: "You must confirm you are the child's parent or guardian",
  }),
});
export type ConsentInput = z.infer<typeof consentInputSchema>;

/** Body of POST /auth/register. */
export const registerInputSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    displayName: displayNameSchema,
    consent: consentInputSchema,
  })
  .superRefine((value, ctx) => {
    const message = passwordWeakness(value.password, {
      email: value.email,
      displayName: value.displayName,
    });
    if (message) ctx.addIssue({ code: "custom", path: ["password"], message });
  });
export type RegisterInput = z.infer<typeof registerInputSchema>;

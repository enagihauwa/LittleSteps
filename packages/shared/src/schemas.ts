import { z } from "zod";

import { AVATAR_KEYS, LIMITS } from "./constants";
import { AGE_GROUPS } from "./enums";

/** Trimmed, lower-cased email; the API stores it in this normalised form. */
export const emailSchema = z.string().trim().toLowerCase().max(LIMITS.EMAIL_MAX).pipe(z.email());

/** Length rules only; the API additionally rejects very common passwords. */
export const passwordSchema = z
  .string()
  .min(LIMITS.PASSWORD_MIN, `Use at least ${LIMITS.PASSWORD_MIN} characters`)
  .max(LIMITS.PASSWORD_MAX);

export const displayNameSchema = z
  .string()
  .trim()
  .min(LIMITS.DISPLAY_NAME_MIN)
  .max(LIMITS.DISPLAY_NAME_MAX);

/** Child nickname: the only name we collect for a child. */
export const nicknameSchema = z.string().trim().min(LIMITS.NICKNAME_MIN).max(LIMITS.NICKNAME_MAX);

export const ageGroupSchema = z.enum(AGE_GROUPS);
export const avatarKeySchema = z.enum(AVATAR_KEYS);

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

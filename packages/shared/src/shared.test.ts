import { describe, expect, it } from "vitest";

import {
  ACTIVITY_TYPES,
  AGE_GROUPS,
  AVATAR_KEYS,
  CATEGORY_SLUGS,
  childInputSchema,
  emailSchema,
  isAgeAppropriate,
  LIMITS,
  nicknameSchema,
  paginationQuerySchema,
  passwordSchema,
} from "./index";

describe("enums and constants", () => {
  it("lists every age group and activity type once", () => {
    expect(AGE_GROUPS).toEqual(["AGE_2", "AGE_3", "AGE_4", "AGE_5"]);
    expect(new Set(ACTIVITY_TYPES).size).toBe(ACTIVITY_TYPES.length);
    expect(ACTIVITY_TYPES).toContain("MATCHING");
  });

  it("has unique avatars and the five MVP categories", () => {
    expect(new Set(AVATAR_KEYS).size).toBe(AVATAR_KEYS.length);
    expect(CATEGORY_SLUGS).toHaveLength(5);
  });

  it("keeps limits consistent with the product requirements", () => {
    expect(LIMITS.MAX_CHILDREN_PER_PARENT).toBe(6);
    expect(LIMITS.PASSWORD_MIN).toBe(10);
    expect(LIMITS.STARS_MAX).toBe(3);
    expect(LIMITS.BREAK_REMINDER_DEFAULT_MINUTES).toBeGreaterThanOrEqual(
      LIMITS.BREAK_REMINDER_MIN_MINUTES,
    );
  });

  it("checks age appropriateness against the minimum age", () => {
    expect(isAgeAppropriate("AGE_2", "AGE_2")).toBe(true);
    expect(isAgeAppropriate("AGE_2", "AGE_5")).toBe(true);
    expect(isAgeAppropriate("AGE_4", "AGE_3")).toBe(false);
  });
});

describe("schemas", () => {
  it("normalises and validates email", () => {
    expect(emailSchema.parse("  Parent@Example.COM ")).toBe("parent@example.com");
    expect(emailSchema.safeParse("not-an-email").success).toBe(false);
    expect(emailSchema.safeParse("a".repeat(250) + "@x.io").success).toBe(false);
  });

  it("enforces password length bounds", () => {
    expect(passwordSchema.safeParse("short").success).toBe(false);
    expect(passwordSchema.safeParse("a".repeat(10)).success).toBe(true);
    expect(passwordSchema.safeParse("a".repeat(129)).success).toBe(false);
  });

  it("trims nicknames and enforces 1-20 characters", () => {
    expect(nicknameSchema.parse("  Ada ")).toBe("Ada");
    expect(nicknameSchema.safeParse("   ").success).toBe(false);
    expect(nicknameSchema.safeParse("x".repeat(21)).success).toBe(false);
    expect(nicknameSchema.safeParse("x".repeat(20)).success).toBe(true);
  });

  it("accepts a valid child profile and rejects unknown avatars or ages", () => {
    const ok = { nickname: "Ada", ageGroup: "AGE_3", avatarKey: "fox" };
    expect(childInputSchema.parse(ok)).toEqual(ok);
    expect(childInputSchema.safeParse({ ...ok, avatarKey: "dragon" }).success).toBe(false);
    expect(childInputSchema.safeParse({ ...ok, ageGroup: "AGE_9" }).success).toBe(false);
  });

  it("does not let extra personal fields through", () => {
    const parsed = childInputSchema.parse({
      nickname: "Ada",
      ageGroup: "AGE_3",
      avatarKey: "fox",
      surname: "Lovelace",
    });
    expect(parsed).not.toHaveProperty("surname");
  });

  it("applies pagination defaults and caps page size", () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20 });
    expect(paginationQuerySchema.parse({ page: "2", pageSize: "50" })).toEqual({
      page: 2,
      pageSize: 50,
    });
    expect(paginationQuerySchema.safeParse({ pageSize: "1000" }).success).toBe(false);
  });
});

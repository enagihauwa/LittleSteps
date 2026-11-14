import { AGE_GROUPS, childInputSchema, LIMITS } from "@littlesteps/shared";
import { describe, expect, it } from "vitest";

describe("@littlesteps/shared in the web app", () => {
  it("resolves the workspace package (constants and schemas)", () => {
    expect(LIMITS.MAX_CHILDREN_PER_PARENT).toBe(6);
    expect(AGE_GROUPS).toContain("AGE_3");
    expect(
      childInputSchema.safeParse({ nickname: "Ada", ageGroup: "AGE_3", avatarKey: "fox" }).success,
    ).toBe(true);
  });
});

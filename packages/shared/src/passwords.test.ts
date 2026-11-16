import { describe, expect, it } from "vitest";

import {
  consentInputSchema,
  isCommonPassword,
  PASSWORD_MESSAGES,
  passwordWeakness,
  registerInputSchema,
} from "./index";

describe("passwordWeakness", () => {
  it.each([
    "password123",
    "Password123", // case does not matter
    "PASSWORD1234",
    "1234567890",
    "qwertyuiop",
    "iloveyou123",
    "1q2w3e4r5t",
    "LittleSteps123",
  ])("rejects the common password %s", (password) => {
    expect(passwordWeakness(password)).toBe(PASSWORD_MESSAGES.common);
  });

  it.each(["Password1!", "p@ssword!!", "Welcome2024!!", "iloveyou-2024", "Qwerty_9876"])(
    "rejects a weak word dressed up with digits or symbols: %s",
    (password) => {
      expect(passwordWeakness(password)).toBe(PASSWORD_MESSAGES.common);
    },
  );

  it.each([
    "1111111111",
    "aaaaaaaaaaaa",
    "abababababab",
    "abcabcabcabc",
    "0123456789",
    "abcdefghijk",
    "9876543210",
  ])("rejects the pattern %s", (password) => {
    expect(passwordWeakness(password)).not.toBeNull();
  });

  it.each([
    "correct horse battery staple",
    "purple-giraffe-eats-pancakes",
    "T0ddler!sBedtime#7",
    "k3Fj9s-Qw2mZ",
    "my cat is called Biscuit",
  ])("accepts %s", (password) => {
    expect(passwordWeakness(password)).toBeNull();
  });

  it("does not reject a long passphrase just because it contains a weak word", () => {
    expect(passwordWeakness("welcome to the jungle we have fun")).toBeNull();
    expect(passwordWeakness("the password is hidden under the mat")).toBeNull();
  });

  it("rejects the email address, its local part or the name as the password", () => {
    const context = { email: "ada.lovelace@example.com", displayName: "Ada Lovelace" };
    expect(passwordWeakness("ada.lovelace@example.com", context)).toBe(PASSWORD_MESSAGES.personal);
    expect(passwordWeakness("Ada.Lovelace", context)).toBe(PASSWORD_MESSAGES.personal);
    expect(passwordWeakness("adalovelace", context)).toBe(PASSWORD_MESSAGES.personal);
    expect(passwordWeakness("ADA LOVELACE", context)).toBe(PASSWORD_MESSAGES.personal);
    expect(passwordWeakness("a different long phrase", context)).toBeNull();
  });

  it("ignores very short names and emails (they cannot match meaningfully)", () => {
    expect(
      passwordWeakness("correct horse battery", { email: "a@b.co", displayName: "Al" }),
    ).toBeNull();
  });

  it("isCommonPassword is only true for the common-password reason", () => {
    expect(isCommonPassword("password123")).toBe(true);
    expect(isCommonPassword("aaaaaaaaaaaa")).toBe(false); // a pattern, not a listed password
    expect(isCommonPassword("correct horse battery")).toBe(false);
  });
});

describe("consentInputSchema", () => {
  const valid = {
    privacyNoticeVersion: "2026-11-01",
    termsVersion: "2026-11-01",
    parentalConsent: true,
  };

  it("accepts a complete consent and trims versions", () => {
    expect(consentInputSchema.parse({ ...valid, termsVersion: " 2026-11-01 " }).termsVersion).toBe(
      "2026-11-01",
    );
  });

  it("requires parental consent to be exactly true", () => {
    for (const parentalConsent of [false, "true", 1, undefined]) {
      expect(consentInputSchema.safeParse({ ...valid, parentalConsent }).success).toBe(false);
    }
  });

  it("requires both versions", () => {
    expect(consentInputSchema.safeParse({ ...valid, privacyNoticeVersion: "" }).success).toBe(
      false,
    );
    expect(consentInputSchema.safeParse({ ...valid, termsVersion: undefined }).success).toBe(false);
  });
});

describe("registerInputSchema", () => {
  const valid = {
    email: "  Ada@Example.COM ",
    password: "purple-giraffe-eats-pancakes",
    displayName: "  Ada  ",
    consent: {
      privacyNoticeVersion: "2026-11-01",
      termsVersion: "2026-11-01",
      parentalConsent: true,
    },
  };

  it("accepts a valid registration and normalises email and name", () => {
    const parsed = registerInputSchema.parse(valid);
    expect(parsed.email).toBe("ada@example.com");
    expect(parsed.displayName).toBe("Ada");
    expect(parsed.password).toBe("purple-giraffe-eats-pancakes"); // never altered
  });

  it("reports a weak password against the password field with a human message", () => {
    const result = registerInputSchema.safeParse({ ...valid, password: "password123" });
    expect(result.success).toBe(false);
    const issue = result.error?.issues.find((i) => i.path[0] === "password");
    expect(issue?.message).toBe(PASSWORD_MESSAGES.common);
  });

  it("rejects a password made from the email", () => {
    const result = registerInputSchema.safeParse({
      ...valid,
      email: "biscuit.the.cat@example.com",
      password: "biscuit.the.cat",
    });
    expect(result.success).toBe(false);
  });

  it("enforces length limits (10 to 128)", () => {
    expect(registerInputSchema.safeParse({ ...valid, password: "x7Qp-2mZk" }).success).toBe(false); // 9
    expect(registerInputSchema.safeParse({ ...valid, password: "x7Qp-2mZkL" }).success).toBe(true); // 10
    expect(registerInputSchema.safeParse({ ...valid, password: "aB3-".repeat(33) }).success).toBe(
      false,
    ); // 132
  });

  it("requires consent", () => {
    expect(registerInputSchema.safeParse({ ...valid, consent: undefined }).success).toBe(false);
    expect(
      registerInputSchema.safeParse({
        ...valid,
        consent: { ...valid.consent, parentalConsent: false },
      }).success,
    ).toBe(false);
  });
});

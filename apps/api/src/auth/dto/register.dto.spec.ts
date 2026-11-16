import { ValidationFailedException } from "../../common/filters/all-exceptions.filter";
import { createValidationPipe } from "../../common/pipes/validation.pipe";
import { RegisterDto } from "./register.dto";

const pipe = createValidationPipe();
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

/** 128 characters, no repeating pattern (a small fixed-seed generator keeps it stable). */
const LONG_128 = (() => {
  const alphabet = "qWe9rTy-uI0pZx_cVbNmAsDfGhJkL";
  let seed = 12345;
  return Array.from({ length: 128 }, () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return alphabet[seed % alphabet.length];
  }).join("");
})();

async function run(body: unknown): Promise<RegisterDto> {
  return (await pipe.transform(body, { type: "body", metatype: RegisterDto })) as RegisterDto;
}

async function failures(body: unknown): Promise<Record<string, string>> {
  const error = await run(body).then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ValidationFailedException);
  const result: Record<string, string> = {};
  for (const d of (error as ValidationFailedException).details) result[d.field] ??= d.message;
  return result;
}

describe("RegisterDto validation", () => {
  it("accepts a valid body and normalises email and display name", async () => {
    const dto = await run(valid);
    expect(dto.email).toBe("ada@example.com");
    expect(dto.displayName).toBe("Ada");
    expect(dto.password).toBe(valid.password); // never altered
    expect(dto.consent.parentalConsent).toBe(true);
  });

  it("reports every missing field with a plain-language message", async () => {
    const result = await failures({});
    expect(Object.keys(result).sort()).toEqual(["consent", "displayName", "email", "password"]);
    expect(result["email"]).toBe("Enter a valid email address, like name@example.com");
    expect(result["displayName"]).toBe("Enter your name");
  });

  it.each(["not-an-email", "a@", "@b.co", "a b@c.co", "a@b", "", " "])(
    "rejects the email %p",
    async (email) => {
      expect(await failures({ ...valid, email })).toHaveProperty("email");
    },
  );

  it("rejects an email over 254 characters", async () => {
    expect(await failures({ ...valid, email: `${"a".repeat(250)}@example.com` })).toHaveProperty(
      "email",
    );
  });

  it("enforces the password length limits", async () => {
    expect(await failures({ ...valid, password: "x7Qp-2mZk" })).toHaveProperty("password"); // 9
    await expect(run({ ...valid, password: "x7Qp-2mZkL" })).resolves.toBeDefined(); // 10
    await expect(run({ ...valid, password: LONG_128 })).resolves.toBeDefined(); // 128
    expect(await failures({ ...valid, password: LONG_128 + "a" })).toHaveProperty("password"); // 129
  });

  it.each([
    ["a common password", "password123", /too common/],
    ["a weak word with digits", "Welcome2024!!", /too common/],
    ["a repeated pattern", "1212121212", /repeated or sequential/],
    ["a sequence", "mnopqrstuv", /repeated or sequential/],
  ])("rejects %s with a helpful message", async (_name, password, message) => {
    expect((await failures({ ...valid, password }))["password"]).toMatch(message);
  });

  it("rejects a password built from the email or the name", async () => {
    expect(
      (
        await failures({
          ...valid,
          email: "biscuit.the.cat@example.com",
          password: "biscuit.the.cat",
        })
      )["password"],
    ).toMatch(/email address or name/);
    expect(
      (await failures({ ...valid, displayName: "Biscuit Cat", password: "Biscuit Cat" }))[
        "password"
      ],
    ).toMatch(/email address or name/);
  });

  it("rejects passwords that are not text", async () => {
    for (const password of [1234567890, null, ["a"], { a: 1 }, true]) {
      expect(await failures({ ...valid, password })).toHaveProperty("password");
    }
  });

  it("checks the display name length after trimming", async () => {
    expect(await failures({ ...valid, displayName: "   " })).toHaveProperty("displayName");
    expect(await failures({ ...valid, displayName: "x".repeat(61) })).toHaveProperty("displayName");
    await expect(run({ ...valid, displayName: "x".repeat(60) })).resolves.toBeDefined();
  });

  it("requires consent, with parental consent exactly true", async () => {
    expect(await failures({ ...valid, consent: undefined })).toHaveProperty("consent");
    for (const parentalConsent of [false, "true", 1, null, undefined]) {
      const result = await failures({ ...valid, consent: { ...valid.consent, parentalConsent } });
      expect(result).toHaveProperty(["consent.parentalConsent"]);
    }
    expect(
      await failures({ ...valid, consent: { ...valid.consent, termsVersion: "" } }),
    ).toHaveProperty(["consent.termsVersion"]);
    expect(
      await failures({
        ...valid,
        consent: { ...valid.consent, privacyNoticeVersion: "x".repeat(21) },
      }),
    ).toHaveProperty(["consent.privacyNoticeVersion"]);
  });

  it("rejects unknown properties, including inside consent (no mass assignment)", async () => {
    expect(await failures({ ...valid, role: "admin" })).toHaveProperty("role");
    expect(await failures({ ...valid, id: "x", passwordHash: "x" })).toHaveProperty("id");
    expect(await failures({ ...valid, consent: { ...valid.consent, extra: 1 } })).toHaveProperty([
      "consent.extra",
    ]);
  });
});

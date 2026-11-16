import { POLICY_VERSIONS } from "@littlesteps/shared";
import * as argon2 from "argon2";

import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const PASSWORD = "purple-giraffe-eats-pancakes";
const CONSENT = {
  privacyNoticeVersion: POLICY_VERSIONS.privacyNotice,
  termsVersion: POLICY_VERSIONS.terms,
  parentalConsent: true,
};

function body(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    email: "ada@example.com",
    password: PASSWORD,
    displayName: "Ada",
    consent: CONSENT,
    ...overrides,
  };
}

describe("POST /api/v1/auth/register (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  const register = (payload: unknown) =>
    t
      .agent()
      .post("/api/v1/auth/register")
      .send(payload as object);
  const parentCount = () => db.prisma.parent.count();

  describe("success", () => {
    it("creates the parent and returns it without any secret", async () => {
      const res = await register(body());
      expect(res.status).toBe(201);
      expect(Object.keys(res.body as object).sort()).toEqual([
        "breakReminderMinutes",
        "createdAt",
        "displayName",
        "email",
        "id",
      ]);
      expect(res.body).toMatchObject({ email: "ada@example.com", displayName: "Ada" });
      expect(res.body.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(new Date(res.body.createdAt as string).getTime()).not.toBeNaN();
      expect(res.headers["x-request-id"]).toBeTruthy();
    });

    it("stores an Argon2id hash of the password (not the password) with the documented settings", async () => {
      await register(body());
      const row = await db.prisma.parent.findUniqueOrThrow({ where: { email: "ada@example.com" } });
      expect(row.passwordHash.startsWith("$argon2id$v=19$m=19456,t=2,p=1$")).toBe(true);
      expect(row.passwordHash).not.toContain(PASSWORD);
      expect(await argon2.verify(row.passwordHash, PASSWORD)).toBe(true);
      expect(await argon2.verify(row.passwordHash, `${PASSWORD}x`)).toBe(false);
    });

    it("gives two parents with the same password different hashes (unique salts)", async () => {
      await register(body({ email: "one@example.com" }));
      await register(body({ email: "two@example.com" }));
      const rows = await db.prisma.parent.findMany();
      expect(rows).toHaveLength(2);
      expect(rows[0]?.passwordHash).not.toBe(rows[1]?.passwordHash);
    });

    it("normalises the email (trim, lower-case) and trims the name", async () => {
      const res = await register(
        body({ email: "  Ada.Lovelace@EXAMPLE.com ", displayName: "  Ada L.  " }),
      );
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ email: "ada.lovelace@example.com", displayName: "Ada L." });
      const row = await db.prisma.parent.findFirstOrThrow();
      expect(row.email).toBe("ada.lovelace@example.com");
      expect(row.displayName).toBe("Ada L.");
    });

    it("applies the default break reminder", async () => {
      await register(body());
      expect((await db.prisma.parent.findFirstOrThrow()).breakReminderMinutes).toBe(20);
    });

    it("accepts passwords of exactly 10 and 128 characters, and unicode passphrases", async () => {
      const exactly10 = "x7Qp-2mZkL";
      const exactly128 = (() => {
        const alphabet = "qWe9rTy-uI0pZx_cVbNmAsDfGhJkL";
        let seed = 12345;
        return Array.from({ length: 128 }, () => {
          seed = (seed * 1103515245 + 12345) % 2147483648;
          return alphabet[seed % alphabet.length];
        }).join("");
      })();
      expect((await register(body({ email: "a@example.com", password: exactly10 }))).status).toBe(
        201,
      );
      expect((await register(body({ email: "b@example.com", password: exactly128 }))).status).toBe(
        201,
      );
      expect(
        (await register(body({ email: "c@example.com", password: "pässwörd-🦊-とても長い-密码" })))
          .status,
      ).toBe(201);
    });

    it("signs the parent in: httpOnly session cookies are set, and no token is in the body", async () => {
      const res = await register(body());
      const cookies = (res.headers["set-cookie"] as unknown as string[])
        .map((c) => c.split("=")[0])
        .sort();
      expect(cookies).toEqual(["ls_at", "ls_rt"]);
      for (const cookie of res.headers["set-cookie"] as unknown as string[]) {
        expect(cookie).toMatch(/HttpOnly/i);
        expect(cookie).toMatch(/SameSite=Lax/i);
      }
      expect(JSON.stringify(res.body)).not.toMatch(/token/i);
    });
  });

  describe("duplicate email", () => {
    it("answers 409 with a generic message and does not create a second parent", async () => {
      await register(body());
      const res = await register(
        body({ displayName: "Someone else", password: "another-long-password-1" }),
      );
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        statusCode: 409,
        code: "CONFLICT",
        message: "We could not create an account with those details",
      });
      expect(JSON.stringify(res.body)).not.toContain("ada@example.com");
      expect(res.headers["set-cookie"]).toBeUndefined(); // no session for a duplicate
      expect(await parentCount()).toBe(1);
    });

    it("does not overwrite the existing parent's password or name", async () => {
      await register(body());
      const before = await db.prisma.parent.findFirstOrThrow();
      await register(body({ displayName: "Attacker", password: "attacker-chosen-password" }));
      const after = await db.prisma.parent.findFirstOrThrow();
      expect(after.passwordHash).toBe(before.passwordHash);
      expect(after.displayName).toBe("Ada");
    });

    it("treats different capitalisation and surrounding spaces as the same email", async () => {
      await register(body({ email: "ada@example.com" }));
      expect((await register(body({ email: "ADA@Example.com" }))).status).toBe(409);
      expect((await register(body({ email: "  ada@example.com  " }))).status).toBe(409);
      expect(await parentCount()).toBe(1);
    });

    it("lets only one of two simultaneous registrations win", async () => {
      const results = await Promise.all([
        register(body({ email: "race@example.com" })),
        register(body({ email: "race@example.com", displayName: "Second" })),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(await parentCount()).toBe(1);
    });

    it("takes about as long as a success (the password is hashed either way)", async () => {
      await register(body());
      const time = async (email: string) => {
        const start = performance.now();
        await register(body({ email }));
        return performance.now() - start;
      };
      const fresh = await time("fresh@example.com");
      const duplicate = await time("ada@example.com");
      // Hashing dominates both; a duplicate that skipped it would be many times faster.
      expect(duplicate).toBeGreaterThan(fresh * 0.3);
    });
  });

  describe("validation", () => {
    const cases: [string, Record<string, unknown>, string][] = [
      ["missing email", { email: undefined }, "email"],
      ["not an email", { email: "not-an-email" }, "email"],
      ["email with spaces inside", { email: "a b@example.com" }, "email"],
      ["too-long email", { email: `${"a".repeat(250)}@example.com` }, "email"],
      ["missing password", { password: undefined }, "password"],
      ["9-character password", { password: "x7Qp-2mZk" }, "password"],
      ["129-character password", { password: "a".repeat(129) }, "password"],
      ["common password", { password: "password123" }, "password"],
      ["common password in other case", { password: "PassWord1234" }, "password"],
      ["weak word with digits", { password: "Welcome2024!!" }, "password"],
      ["repeated characters", { password: "1111111111" }, "password"],
      ["sequence", { password: "mnopqrstuv" }, "password"],
      [
        "password equal to the email",
        { email: "biscuit.cat@example.com", password: "biscuit.cat@example.com" },
        "password",
      ],
      [
        "password equal to the name",
        { displayName: "Biscuit the Cat", password: "Biscuit the Cat" },
        "password",
      ],
      ["numeric password", { password: 1234567890 }, "password"],
      ["missing name", { displayName: undefined }, "displayName"],
      ["blank name", { displayName: "   " }, "displayName"],
      ["61-character name", { displayName: "x".repeat(61) }, "displayName"],
      ["missing consent", { consent: undefined }, "consent"],
      [
        "parental consent false",
        { consent: { ...CONSENT, parentalConsent: false } },
        "consent.parentalConsent",
      ],
      [
        "parental consent as text",
        { consent: { ...CONSENT, parentalConsent: "true" } },
        "consent.parentalConsent",
      ],
      [
        "missing terms version",
        { consent: { ...CONSENT, termsVersion: undefined } },
        "consent.termsVersion",
      ],
      ["unknown property", { role: "admin" }, "role"],
      ["client-supplied id", { id: "00000000-0000-0000-0000-000000000000" }, "id"],
      ["client-supplied password hash", { passwordHash: "x" }, "passwordHash"],
      [
        "unknown property inside consent",
        { consent: { ...CONSENT, extra: true } },
        "consent.extra",
      ],
    ];

    it.each(cases)(
      "rejects %s with 400 and a message for the right field",
      async (_name, overrides, field) => {
        const res = await register(body(overrides));
        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({ statusCode: 400, code: "VALIDATION_FAILED" });
        const fields = (res.body.details as { field: string; message: string }[]).map(
          (d) => d.field,
        );
        expect(fields).toContain(field);
        for (const detail of res.body.details as { message: string }[])
          expect(detail.message.length).toBeGreaterThan(5);
        expect(await parentCount()).toBe(0);
      },
    );

    it("rejects an empty body and malformed JSON without creating anything", async () => {
      expect((await register({})).status).toBe(400);
      const malformed = await t
        .agent()
        .post("/api/v1/auth/register")
        .set("Content-Type", "application/json")
        .send("{not json");
      expect(malformed.status).toBe(400);
      expect(await parentCount()).toBe(0);
    });

    it("never echoes the password back in an error", async () => {
      const secret = "tiny-pw1";
      const res = await register(body({ password: secret }));
      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body)).not.toContain(secret);
    });

    it("explains a weak password in plain words", async () => {
      const res = await register(body({ password: "password123" }));
      const detail = (res.body.details as { field: string; message: string }[]).find(
        (d) => d.field === "password",
      );
      expect(detail?.message).toBe(
        "That password is too common. Choose something harder to guess.",
      );
    });
  });

  describe("secrets never leave the server", () => {
    it("neither the password nor the hash appears in any success or error response", async () => {
      const responses = [
        await register(body()),
        await register(body()), // duplicate
        await register(body({ password: "password123" })), // weak
        await register(body({ email: "bad" })),
      ];
      const hash = (await db.prisma.parent.findFirstOrThrow()).passwordHash;
      for (const res of responses) {
        const text = JSON.stringify(res.body) + JSON.stringify(res.headers);
        expect(text).not.toContain(PASSWORD);
        expect(text).not.toContain("password123");
        expect(text).not.toContain(hash);
        expect(text).not.toContain("$argon2");
        expect(text.toLowerCase()).not.toContain("passwordhash");
      }
    });

    it("the account can later be verified with the password (the hash is usable)", async () => {
      await register(body());
      const row = await db.prisma.parent.findFirstOrThrow();
      expect(await argon2.verify(row.passwordHash, PASSWORD)).toBe(true);
    });
  });
});

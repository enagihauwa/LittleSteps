import { randomUUID } from "node:crypto";

import { Prisma, type PrismaClient } from "../../src/generated/prisma/client";
import { createTestPrisma } from "../helpers/test-database";

/** Rows created here use this email prefix so cleanup never touches other data. */
const PREFIX = "dbtest-identity-";

function uniqueEmail(): string {
  return `${PREFIX}${randomUUID()}@example.test`;
}

describe("identity schema (real PostgreSQL)", () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = createTestPrisma();
  });

  afterAll(async () => {
    // Cascades remove the children, sessions, tokens and consents of these parents.
    await prisma.parent.deleteMany({ where: { email: { startsWith: PREFIX } } });
    await prisma.$disconnect();
  });

  async function createParent(overrides: Partial<Prisma.ParentCreateInput> = {}) {
    return prisma.parent.create({
      data: {
        email: uniqueEmail(),
        passwordHash: "hash",
        displayName: "Test Parent",
        ...overrides,
      },
    });
  }

  async function expectPrismaError(promise: Promise<unknown>, code: string): Promise<void> {
    const error = await promise.then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect((error as Prisma.PrismaClientKnownRequestError).code).toBe(code);
  }

  describe("parents", () => {
    it("generates a UUID, timestamps and the default break reminder", async () => {
      const parent = await createParent();
      expect(parent.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(parent.breakReminderMinutes).toBe(20);
      expect(parent.createdAt).toBeInstanceOf(Date);
      expect(parent.updatedAt.getTime()).toBeGreaterThanOrEqual(parent.createdAt.getTime());
    });

    it("rejects a duplicate email (unique constraint)", async () => {
      const email = uniqueEmail();
      await createParent({ email });
      await expectPrismaError(createParent({ email }), "P2002");
    });

    it("rejects emails that are not stored trimmed and lower-case", async () => {
      await expect(
        createParent({ email: `${PREFIX}${randomUUID()}@Example.TEST` }),
      ).rejects.toThrow(/Parent_email_normalised_check|check constraint/i);
      await expect(createParent({ email: ` ${uniqueEmail()}` })).rejects.toThrow(
        /Parent_email_normalised_check|check constraint/i,
      );
    });

    it("enforces the break reminder range (5-120 minutes, or null for off)", async () => {
      for (const ok of [5, 120, null]) {
        await expect(createParent({ breakReminderMinutes: ok })).resolves.toBeDefined();
      }
      for (const bad of [4, 121, 0, -1]) {
        await expect(createParent({ breakReminderMinutes: bad })).rejects.toThrow(
          /breakReminderMinutes_range_check|check constraint/i,
        );
      }
    });

    it("rejects a blank display name", async () => {
      await expect(createParent({ displayName: "   " })).rejects.toThrow(
        /displayName_not_blank_check|check constraint/i,
      );
    });
  });

  describe("children", () => {
    it("stores only nickname, age group and avatar for a child", async () => {
      const parent = await createParent();
      const child = await prisma.child.create({
        data: { parentId: parent.id, nickname: "Ada", ageGroup: "AGE_3", avatarKey: "fox" },
      });
      expect(Object.keys(child).sort()).toEqual(
        ["ageGroup", "avatarKey", "createdAt", "id", "nickname", "parentId", "updatedAt"].sort(),
      );
    });

    it("rejects a duplicate nickname for the same parent but allows it for another parent", async () => {
      const a = await createParent();
      const b = await createParent();
      const data = { nickname: "Sam", ageGroup: "AGE_2", avatarKey: "bear" } as const;

      await prisma.child.create({ data: { ...data, parentId: a.id } });
      await expectPrismaError(prisma.child.create({ data: { ...data, parentId: a.id } }), "P2002");
      await expect(
        prisma.child.create({ data: { ...data, parentId: b.id } }),
      ).resolves.toBeDefined();
    });

    it("rejects blank or untrimmed nicknames and nicknames longer than 20 characters", async () => {
      const parent = await createParent();
      const base = { parentId: parent.id, ageGroup: "AGE_4", avatarKey: "owl" } as const;

      await expect(prisma.child.create({ data: { ...base, nickname: "  " } })).rejects.toThrow(
        /nickname_trimmed_not_blank_check|check constraint/i,
      );
      await expect(prisma.child.create({ data: { ...base, nickname: " Ada " } })).rejects.toThrow(
        /nickname_trimmed_not_blank_check|check constraint/i,
      );
      await expect(
        prisma.child.create({ data: { ...base, nickname: "x".repeat(21) } }),
      ).rejects.toThrow();
    });

    it("rejects a child whose parent does not exist (foreign key)", async () => {
      await expectPrismaError(
        prisma.child.create({
          data: { parentId: randomUUID(), nickname: "Ghost", ageGroup: "AGE_2", avatarKey: "cat" },
        }),
        "P2003",
      );
    });

    it("rejects an age group outside the enum", async () => {
      const parent = await createParent();
      await expect(
        prisma.$executeRaw`INSERT INTO "Child" ("parentId","nickname","ageGroup","avatarKey","updatedAt")
          VALUES (${parent.id}::uuid, 'Odd', 'AGE_9'::"AgeGroup", 'fox', now())`,
      ).rejects.toThrow();
    });
  });

  describe("sessions, reset tokens and consent", () => {
    it("keeps refresh and reset token hashes unique", async () => {
      const parent = await createParent();
      const expiresAt = new Date(Date.now() + 60_000);
      const tokenHash = randomUUID();

      await prisma.refreshSession.create({
        data: { parentId: parent.id, familyId: randomUUID(), tokenHash, expiresAt },
      });
      await expectPrismaError(
        prisma.refreshSession.create({
          data: { parentId: parent.id, familyId: randomUUID(), tokenHash, expiresAt },
        }),
        "P2002",
      );

      const resetHash = randomUUID();
      await prisma.passwordResetToken.create({
        data: { parentId: parent.id, tokenHash: resetHash, expiresAt },
      });
      await expectPrismaError(
        prisma.passwordResetToken.create({
          data: { parentId: parent.id, tokenHash: resetHash, expiresAt },
        }),
        "P2002",
      );
    });

    it("records consent per policy type and version", async () => {
      const parent = await createParent();
      await prisma.consentRecord.createMany({
        data: [
          { parentId: parent.id, type: "PRIVACY_NOTICE", version: "2026-11-01" },
          { parentId: parent.id, type: "TERMS", version: "2026-11-01" },
          { parentId: parent.id, type: "PARENTAL_CONSENT", version: "2026-11-01" },
        ],
      });
      const records = await prisma.consentRecord.findMany({ where: { parentId: parent.id } });
      expect(records).toHaveLength(3);
      expect(records.every((r) => r.acceptedAt instanceof Date)).toBe(true);
    });
  });

  describe("deletion behaviour", () => {
    it("deleting a parent removes their children, sessions, reset tokens and consents", async () => {
      const parent = await createParent();
      const other = await createParent();
      const expiresAt = new Date(Date.now() + 60_000);

      await prisma.child.createMany({
        data: [
          { parentId: parent.id, nickname: "One", ageGroup: "AGE_2", avatarKey: "fox" },
          { parentId: parent.id, nickname: "Two", ageGroup: "AGE_3", avatarKey: "bear" },
          { parentId: other.id, nickname: "Keep", ageGroup: "AGE_5", avatarKey: "owl" },
        ],
      });
      await prisma.refreshSession.create({
        data: { parentId: parent.id, familyId: randomUUID(), tokenHash: randomUUID(), expiresAt },
      });
      await prisma.passwordResetToken.create({
        data: { parentId: parent.id, tokenHash: randomUUID(), expiresAt },
      });
      await prisma.consentRecord.create({
        data: { parentId: parent.id, type: "TERMS", version: "2026-11-01" },
      });

      await prisma.parent.delete({ where: { id: parent.id } });

      const where = { parentId: parent.id };
      expect(await prisma.child.count({ where })).toBe(0);
      expect(await prisma.refreshSession.count({ where })).toBe(0);
      expect(await prisma.passwordResetToken.count({ where })).toBe(0);
      expect(await prisma.consentRecord.count({ where })).toBe(0);
      // Another parent's data is untouched.
      expect(await prisma.child.count({ where: { parentId: other.id } })).toBe(1);
    });

    it("deleting one child leaves the parent and siblings intact", async () => {
      const parent = await createParent();
      const [a, b] = await Promise.all(
        ["A", "B"].map((nickname) =>
          prisma.child.create({
            data: { parentId: parent.id, nickname, ageGroup: "AGE_2", avatarKey: "fox" },
          }),
        ),
      );
      await prisma.child.delete({ where: { id: a!.id } });

      expect(await prisma.parent.count({ where: { id: parent.id } })).toBe(1);
      expect(await prisma.child.findMany({ where: { parentId: parent.id } })).toEqual([
        expect.objectContaining({ id: b!.id }),
      ]);
    });
  });
});

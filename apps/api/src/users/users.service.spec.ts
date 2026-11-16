import { Prisma } from "../generated/prisma/client";
import type { PrismaService } from "../prisma/prisma.service";
import { EmailAlreadyRegisteredError, UsersService } from "./users.service";

function serviceWith(create: jest.Mock) {
  return new UsersService({ parent: { create } } as unknown as PrismaService);
}

const input = {
  email: "ada@example.com",
  passwordHash: "$argon2id$x",
  displayName: "Ada",
  consents: [{ type: "TERMS" as const, version: "2026-11-16" }],
};

describe("UsersService.createParent", () => {
  it("selects only public fields, so the password hash can never be returned", async () => {
    const create = jest.fn().mockResolvedValue({ id: "1" });
    await serviceWith(create).createParent(input);
    const args = create.mock.calls[0]?.[0] as { select: Record<string, boolean>; data: unknown };
    expect(args.select).toEqual({
      id: true,
      email: true,
      displayName: true,
      breakReminderMinutes: true,
      createdAt: true,
    });
    expect(args.select).not.toHaveProperty("passwordHash");
    expect(args.data).toEqual({
      email: input.email,
      passwordHash: input.passwordHash,
      displayName: input.displayName,
      consents: { create: input.consents },
    });
  });

  it("maps the unique-email violation (P2002) to EmailAlreadyRegisteredError", async () => {
    const create = jest.fn().mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "test",
      }),
    );
    await expect(serviceWith(create).createParent(input)).rejects.toBeInstanceOf(
      EmailAlreadyRegisteredError,
    );
  });

  it("does not turn other database errors into duplicates", async () => {
    const other = new Prisma.PrismaClientKnownRequestError("Foreign key", {
      code: "P2003",
      clientVersion: "test",
    });
    await expect(serviceWith(jest.fn().mockRejectedValue(other)).createParent(input)).rejects.toBe(
      other,
    );
    const plain = new Error("connection lost");
    await expect(serviceWith(jest.fn().mockRejectedValue(plain)).createParent(input)).rejects.toBe(
      plain,
    );
  });
});

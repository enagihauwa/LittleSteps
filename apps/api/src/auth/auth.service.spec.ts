import { ConflictException } from "@nestjs/common";

import type { ParentDto } from "../users/parent.dto";
import { EmailAlreadyRegisteredError, type UsersService } from "../users/users.service";
import { AuthService, DUPLICATE_EMAIL_MESSAGE } from "./auth.service";
import type { RegisterDto } from "./dto/register.dto";
import type { PasswordHasher } from "./password-hasher.service";

const dto: RegisterDto = {
  email: "ada@example.com",
  password: "purple-giraffe-eats-pancakes",
  displayName: "Ada",
  consent: {
    privacyNoticeVersion: "2026-11-01",
    termsVersion: "2026-11-01",
    parentalConsent: true,
  },
};

const parent: ParentDto = {
  id: "0b6c8c6e-6a43-4b7e-9d52-1c1f0d2f6a11",
  email: "ada@example.com",
  displayName: "Ada",
  createdAt: new Date("2026-11-16T10:00:00Z"),
};

function setup() {
  const calls: string[] = [];
  const hasher = {
    hash: jest.fn(async (password: string) => {
      calls.push("hash");
      return `hashed(${password.length})`;
    }),
  };
  const users = {
    createParent: jest.fn(async (_input: unknown) => {
      calls.push("create");
      return parent;
    }),
  };
  const service = new AuthService(
    users as unknown as UsersService,
    hasher as unknown as PasswordHasher,
  );
  return { service, hasher, users, calls };
}

describe("AuthService.register", () => {
  it("stores the HASH, never the password, and returns the parent without a hash", async () => {
    const { service, users } = setup();
    const result = await service.register(dto);

    expect(users.createParent).toHaveBeenCalledWith({
      email: "ada@example.com",
      passwordHash: `hashed(${dto.password.length})`,
      displayName: "Ada",
    });
    const stored = JSON.stringify(users.createParent.mock.calls[0]);
    expect(stored).not.toContain(dto.password);
    expect(result).toEqual(parent);
    expect(Object.keys(result)).not.toContain("passwordHash");
  });

  it("does not pass consent details on (they are stored by TKT-027)", async () => {
    const { service, users } = setup();
    await service.register(dto);
    expect(JSON.stringify(users.createParent.mock.calls[0])).not.toContain("privacyNoticeVersion");
  });

  it("hashes BEFORE touching the database, so timing does not reveal whether the email exists", async () => {
    const { service, calls } = setup();
    await service.register(dto);
    expect(calls).toEqual(["hash", "create"]);
  });

  it("still hashes when the email is already registered, and answers with a generic 409", async () => {
    const { service, hasher, users } = setup();
    users.createParent.mockRejectedValueOnce(new EmailAlreadyRegisteredError());
    const error = await service.register(dto).catch((e: unknown) => e);

    expect(hasher.hash).toHaveBeenCalledTimes(1);
    expect(error).toBeInstanceOf(ConflictException);
    const body = (error as ConflictException).getResponse() as { message: string; code: string };
    expect(body).toEqual({ message: DUPLICATE_EMAIL_MESSAGE, code: "CONFLICT" });
    expect(JSON.stringify(body)).not.toContain(dto.email);
    expect((error as ConflictException).getStatus()).toBe(409);
  });

  it("lets unexpected errors through unchanged (they become a generic 500)", async () => {
    const { service, users } = setup();
    const boom = new Error("database down");
    users.createParent.mockRejectedValueOnce(boom);
    await expect(service.register(dto)).rejects.toBe(boom);
  });
});

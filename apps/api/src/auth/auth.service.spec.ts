import { POLICY_VERSIONS } from "@littlesteps/shared";
import { ConflictException, UnauthorizedException } from "@nestjs/common";

import { RateLimitedException } from "../common/filters/all-exceptions.filter";
import type { ParentDto } from "../users/parent.dto";
import { EmailAlreadyRegisteredError, type UsersService } from "../users/users.service";
import { AuthService, DUPLICATE_EMAIL_MESSAGE, INVALID_CREDENTIALS_MESSAGE } from "./auth.service";
import type { LoginDto } from "./dto/login.dto";
import type { RegisterDto } from "./dto/register.dto";
import type { LoginBackoff } from "./login-backoff.service";
import type { PasswordHasher } from "./password-hasher.service";
import type { SessionsService } from "./sessions.service";
import type { TokensService } from "./tokens.service";

const dto: RegisterDto = {
  email: "ada@example.com",
  password: "purple-giraffe-eats-pancakes",
  displayName: "Ada",
  consent: {
    privacyNoticeVersion: POLICY_VERSIONS.privacyNotice,
    termsVersion: POLICY_VERSIONS.privacyNotice,
    parentalConsent: true,
  },
};

const parent: ParentDto = {
  id: "0b6c8c6e-6a43-4b7e-9d52-1c1f0d2f6a11",
  email: "ada@example.com",
  displayName: "Ada",
  breakReminderMinutes: 20,
  createdAt: new Date("2026-11-16T10:00:00Z"),
};

const login: LoginDto = { email: "ada@example.com", password: "purple-giraffe-eats-pancakes" };

function setup() {
  const calls: string[] = [];
  const hasher = {
    hash: jest.fn(async (password: string) => {
      calls.push("hash");
      return `hashed(${password.length})`;
    }),
    verify: jest.fn(async (_hash: string, _password: string) => true),
    needsRehash: jest.fn((_hash: string) => false),
  };
  const users = {
    createParent: jest.fn(async (_input: unknown) => {
      calls.push("create");
      return parent;
    }),
    findForLogin: jest.fn(async (_email: string) => ({ ...parent, passwordHash: "stored-hash" })),
    updatePasswordHash: jest.fn(async (_id: string, _hash: string) => undefined),
  };
  const sessions = {
    start: jest.fn(async (_parentId: string) => ({
      token: "refresh-1",
      expiresAt: new Date(),
      familyId: "family-1",
    })),
    rotate: jest.fn(),
    revokeByToken: jest.fn(async (_token: string) => undefined),
  };
  const tokens = { signAccessToken: jest.fn(async (_id: string) => "access-1") };
  const backoff = {
    begin: jest.fn((_email: string) => {
      calls.push("begin");
    }),
    succeeded: jest.fn((_email: string) => {
      calls.push("succeeded");
    }),
  };
  const service = new AuthService(
    users as unknown as UsersService,
    hasher as unknown as PasswordHasher,
    sessions as unknown as SessionsService,
    tokens as unknown as TokensService,
    backoff as unknown as LoginBackoff,
  );
  return { service, hasher, users, sessions, tokens, backoff, calls };
}

async function errorOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (e: unknown) => e,
  );
}

describe("AuthService.register", () => {
  it("stores the HASH, never the password, and returns the parent without a hash", async () => {
    const { service, users } = setup();
    const result = await service.register(dto);

    expect(users.createParent).toHaveBeenCalledWith({
      consents: expect.any(Array),
      email: "ada@example.com",
      passwordHash: `hashed(${dto.password.length})`,
      displayName: "Ada",
    });
    expect(JSON.stringify(users.createParent.mock.calls[0])).not.toContain(dto.password);
    expect(result.parent).toEqual(parent);
    expect(Object.keys(result.parent)).not.toContain("passwordHash");
  });

  it("signs the new parent in (a session and an access token)", async () => {
    const { service, sessions, tokens } = setup();
    const result = await service.register(dto);
    expect(sessions.start).toHaveBeenCalledWith(parent.id);
    expect(tokens.signAccessToken).toHaveBeenCalledWith(parent.id, "family-1");
    expect(result.session).toEqual({ accessToken: "access-1", refreshToken: "refresh-1" });
  });

  it("stores the three consent records with the registration, and nothing else about consent", async () => {
    const { service, users } = setup();
    await service.register(dto);
    const input = users.createParent.mock.calls[0]?.[0] as { consents: unknown };
    expect(input.consents).toEqual([
      { type: "PRIVACY_NOTICE", version: POLICY_VERSIONS.privacyNotice },
      { type: "TERMS", version: POLICY_VERSIONS.terms },
      { type: "PARENTAL_CONSENT", version: POLICY_VERSIONS.terms },
    ]);
  });

  it("refuses a registration for an out-of-date policy before doing any work", async () => {
    const { service, users, hasher } = setup();
    const stale = { ...dto, consent: { ...dto.consent, termsVersion: "2020-01-01" } };
    await expect(service.register(stale)).rejects.toMatchObject({
      details: [{ field: "consent.termsVersion" }],
    });
    expect(hasher.hash).not.toHaveBeenCalled();
    expect(users.createParent).not.toHaveBeenCalled();
  });

  it("hashes BEFORE touching the database, so timing does not reveal whether the email exists", async () => {
    const { service, calls } = setup();
    await service.register(dto);
    expect(calls).toEqual(["hash", "create"]);
  });

  it("still hashes when the email is already registered, answers a generic 409 and starts no session", async () => {
    const { service, hasher, users, sessions } = setup();
    users.createParent.mockRejectedValueOnce(new EmailAlreadyRegisteredError());
    const error = await errorOf(service.register(dto));

    expect(hasher.hash).toHaveBeenCalledTimes(1);
    expect(error).toBeInstanceOf(ConflictException);
    const body = (error as ConflictException).getResponse() as { message: string; code: string };
    expect(body).toEqual({ message: DUPLICATE_EMAIL_MESSAGE, code: "CONFLICT" });
    expect(JSON.stringify(body)).not.toContain(dto.email);
    expect(sessions.start).not.toHaveBeenCalled();
  });

  it("lets unexpected errors through unchanged (they become a generic 500)", async () => {
    const { service, users } = setup();
    const boom = new Error("database down");
    users.createParent.mockRejectedValueOnce(boom);
    await expect(service.register(dto)).rejects.toBe(boom);
  });
});

describe("AuthService.login", () => {
  it("signs in a parent with the right password, without exposing the hash", async () => {
    const { service, hasher } = setup();
    const result = await service.login(login);
    expect(hasher.verify).toHaveBeenCalledWith("stored-hash", login.password);
    expect(result.parent).toEqual(parent);
    expect(JSON.stringify(result.parent)).not.toContain("stored-hash");
    expect(result.session).toEqual({ accessToken: "access-1", refreshToken: "refresh-1" });
  });

  it("a wrong password fails with the generic message and starts no session", async () => {
    const { service, hasher, sessions } = setup();
    hasher.verify.mockResolvedValueOnce(false);
    const error = await errorOf(service.login(login));
    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as UnauthorizedException).getResponse()).toEqual({
      message: INVALID_CREDENTIALS_MESSAGE,
      code: "INVALID_CREDENTIALS",
    });
    expect(sessions.start).not.toHaveBeenCalled();
  });

  it("an unknown email still runs a full password check against a dummy hash and fails identically", async () => {
    const { service, hasher, users } = setup();
    users.findForLogin.mockResolvedValueOnce(null as never);
    const unknownError = (await errorOf(service.login(login))) as UnauthorizedException;

    expect(hasher.hash).toHaveBeenCalledTimes(1); // the dummy hash
    expect(hasher.verify).toHaveBeenCalledTimes(1);
    expect(hasher.verify.mock.calls[0]?.[0]).toBe("hashed(28)"); // checked against the dummy, not "stored-hash"

    hasher.verify.mockResolvedValueOnce(false);
    const wrongPasswordError = (await errorOf(service.login(login))) as UnauthorizedException;
    expect(unknownError.getResponse()).toEqual(wrongPasswordError.getResponse());
    expect(unknownError.getStatus()).toBe(401);
  });

  it("an unknown email is rejected even if the dummy check somehow matches", async () => {
    const { service, hasher, users, sessions } = setup();
    users.findForLogin.mockResolvedValueOnce(null as never);
    hasher.verify.mockResolvedValueOnce(true);
    await expect(service.login(login)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(sessions.start).not.toHaveBeenCalled();
  });

  it("creates the dummy hash once and reuses it", async () => {
    const { service, hasher, users } = setup();
    users.findForLogin.mockResolvedValue(null as never);
    await errorOf(service.login(login));
    await errorOf(service.login(login));
    expect(hasher.hash).toHaveBeenCalledTimes(1);
    expect(hasher.verify).toHaveBeenCalledTimes(2);
  });

  it("upgrades an old, weaker hash after a successful login", async () => {
    const { service, hasher, users } = setup();
    hasher.needsRehash.mockReturnValueOnce(true);
    await service.login(login);
    expect(users.updatePasswordHash).toHaveBeenCalledWith(
      parent.id,
      `hashed(${login.password.length})`,
    );
  });

  it("does not touch the stored hash when it is already strong, or when the password was wrong", async () => {
    const a = setup();
    await a.service.login(login);
    expect(a.users.updatePasswordHash).not.toHaveBeenCalled();

    const b = setup();
    b.hasher.needsRehash.mockReturnValue(true);
    b.hasher.verify.mockResolvedValueOnce(false);
    await errorOf(b.service.login(login));
    expect(b.users.updatePasswordHash).not.toHaveBeenCalled();
  });

  it("a failed hash upgrade does not fail a correct login", async () => {
    const { service, hasher, users } = setup();
    hasher.needsRehash.mockReturnValueOnce(true);
    users.updatePasswordHash.mockRejectedValueOnce(new Error("db hiccup"));
    await expect(service.login(login)).resolves.toMatchObject({ parent });
  });
});

describe("AuthService.login: per-email backoff", () => {
  it("counts the attempt before doing any password work", async () => {
    const { service, calls, hasher } = setup();
    await service.login(login);
    expect(calls[0]).toBe("begin");
    expect(hasher.verify).toHaveBeenCalledTimes(1);
  });

  it("when the email is paused, answers the 429 without touching the database or hashing", async () => {
    const { service, backoff, users, hasher, sessions } = setup();
    const paused = new RateLimitedException(30, "Too many sign-in attempts");
    backoff.begin.mockImplementationOnce(() => {
      throw paused;
    });
    await expect(service.login(login)).rejects.toBe(paused);
    expect(users.findForLogin).not.toHaveBeenCalled();
    expect(hasher.verify).not.toHaveBeenCalled();
    expect(hasher.hash).not.toHaveBeenCalled();
    expect(sessions.start).not.toHaveBeenCalled();
  });

  it("clears the count after a correct password, and only then", async () => {
    const ok = setup();
    await ok.service.login(login);
    expect(ok.backoff.succeeded).toHaveBeenCalledWith(login.email);

    const wrong = setup();
    wrong.hasher.verify.mockResolvedValueOnce(false);
    await errorOf(wrong.service.login(login));
    expect(wrong.backoff.succeeded).not.toHaveBeenCalled();

    const unknown = setup();
    unknown.users.findForLogin.mockResolvedValueOnce(null as never);
    await errorOf(unknown.service.login(login));
    expect(unknown.backoff.succeeded).not.toHaveBeenCalled();
  });
});

describe("AuthService.refresh", () => {
  it("returns a new access token and the next refresh token", async () => {
    const { service, sessions, tokens } = setup();
    sessions.rotate.mockResolvedValueOnce({
      status: "ok",
      parentId: parent.id,
      familyId: "family-1",
      refresh: { token: "refresh-2", expiresAt: new Date(), familyId: "family-1" },
    });
    await expect(service.refresh("refresh-1")).resolves.toEqual({
      accessToken: "access-1",
      refreshToken: "refresh-2",
    });
    expect(sessions.rotate).toHaveBeenCalledWith("refresh-1");
    expect(tokens.signAccessToken).toHaveBeenCalledWith(parent.id, "family-1");
  });

  it.each([["invalid"], ["reused"]] as const)(
    "a %s token is a 401 UNAUTHENTICATED",
    async (status) => {
      const { service, sessions } = setup();
      sessions.rotate.mockResolvedValueOnce({ status });
      const error = await errorOf(service.refresh("refresh-1"));
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect((error as UnauthorizedException).getResponse()).toMatchObject({
        code: "UNAUTHENTICATED",
      });
    },
  );

  it("no token at all is a 401 without touching the database", async () => {
    const { service, sessions } = setup();
    await expect(service.refresh(undefined)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(sessions.rotate).not.toHaveBeenCalled();
  });
});

describe("AuthService.logout", () => {
  it("revokes the session for the token", async () => {
    const { service, sessions } = setup();
    await service.logout("refresh-1");
    expect(sessions.revokeByToken).toHaveBeenCalledWith("refresh-1");
  });

  it("does nothing, without error, when there is no token", async () => {
    const { service, sessions } = setup();
    await expect(service.logout(undefined)).resolves.toBeUndefined();
    expect(sessions.revokeByToken).not.toHaveBeenCalled();
  });
});

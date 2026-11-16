import { type ExecutionContext, ForbiddenException, UnauthorizedException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import type { Reflector } from "@nestjs/core";
import type { Response } from "express";

import type { Env } from "../config/env.schema";
import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
  REFRESH_TTL_MS,
} from "./auth.constants";
import { ClientHeaderGuard } from "./client-header.guard";
import type { RequestWithParent } from "./current-parent.decorator";
import { JwtAuthGuard } from "./jwt-auth.guard";
import type { PasswordResetService } from "./password-reset.service";
import {
  CLEANUP_FIRST_RUN_MS,
  CLEANUP_INTERVAL_MS,
  SessionCleanup,
} from "./session-cleanup.service";
import { SessionCookies } from "./session-cookies.service";
import type { SessionsService } from "./sessions.service";
import type { TokensService } from "./tokens.service";

function contextFor(request: object, isPublic = false): ExecutionContext {
  return {
    getHandler: () => ({ handler: true }),
    getClass: () => ({ class: true }),
    switchToHttp: () => ({ getRequest: () => request }),
    // read by the Reflector stub below
    __public: isPublic,
  } as unknown as ExecutionContext;
}

describe("JwtAuthGuard", () => {
  const reflector = {
    getAllAndOverride: jest.fn((_key: string, targets: unknown[]) => {
      void targets;
      return reflectorAnswer;
    }),
  };
  let reflectorAnswer = false;
  const tokens = { verifyAccessToken: jest.fn() };
  const guard = new JwtAuthGuard(
    reflector as unknown as Reflector,
    tokens as unknown as TokensService,
  );

  beforeEach(() => {
    reflectorAnswer = false;
    tokens.verifyAccessToken.mockReset();
  });

  it("lets public routes through without looking at cookies", async () => {
    reflectorAnswer = true;
    await expect(guard.canActivate(contextFor({ cookies: {} }))).resolves.toBe(true);
    expect(tokens.verifyAccessToken).not.toHaveBeenCalled();
  });

  it("is secure by default: a route that says nothing needs a login", async () => {
    await expect(guard.canActivate(contextFor({ cookies: {} }))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("answers 401 UNAUTHENTICATED for a missing, invalid or non-text cookie", async () => {
    tokens.verifyAccessToken.mockResolvedValue(null);
    for (const cookies of [
      undefined,
      {},
      { [ACCESS_COOKIE]: "bad" },
      { [ACCESS_COOKIE]: 123 },
      { [ACCESS_COOKIE]: ["x"] },
    ]) {
      const error = await guard.canActivate(contextFor({ cookies })).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect((error as UnauthorizedException).getResponse()).toMatchObject({
        code: "UNAUTHENTICATED",
      });
    }
  });

  it("only reads the cookie, never an Authorization header", async () => {
    tokens.verifyAccessToken.mockResolvedValue({ parentId: "p1" });
    const request = { cookies: {}, headers: { authorization: "Bearer valid" } };
    await expect(guard.canActivate(contextFor(request))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(tokens.verifyAccessToken).not.toHaveBeenCalled();
  });

  it("puts the verified parent id on the request", async () => {
    tokens.verifyAccessToken.mockResolvedValue({ parentId: "parent-1", sessionId: "family-1" });
    const request: RequestWithParent = { cookies: { [ACCESS_COOKIE]: "good" } } as never;
    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.parent).toEqual({ id: "parent-1", sessionId: "family-1" });
    expect(tokens.verifyAccessToken).toHaveBeenCalledWith("good");
  });
});

describe("ClientHeaderGuard", () => {
  const guard = new ClientHeaderGuard();
  const request = (method: string, header?: string) => ({
    method,
    header: (name: string) => (name.toLowerCase() === "x-ls-client" ? header : undefined),
  });

  it.each(["GET", "HEAD", "OPTIONS", "get"])("does not require the header for %s", (method) => {
    expect(guard.canActivate(contextFor(request(method)))).toBe(true);
  });

  it.each(["POST", "PATCH", "PUT", "DELETE", "post"])("requires the header for %s", (method) => {
    expect(() => guard.canActivate(contextFor(request(method)))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(contextFor(request(method, "")))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(contextFor(request(method, "mobile")))).toThrow(
      ForbiddenException,
    );
    expect(guard.canActivate(contextFor(request(method, "web")))).toBe(true);
  });

  it("answers FORBIDDEN with a plain message", () => {
    try {
      guard.canActivate(contextFor(request("POST")));
      throw new Error("should have thrown");
    } catch (error) {
      expect((error as ForbiddenException).getResponse()).toEqual({
        message: "Missing or invalid client header",
        code: "FORBIDDEN",
      });
    }
  });
});

describe("SessionCookies", () => {
  function setup(secure: boolean) {
    const config = { get: () => secure } as unknown as ConfigService<Env, true>;
    const cookies = new SessionCookies(config);
    const set: { name: string; value: string; options: Record<string, unknown> }[] = [];
    const cleared: { name: string; options: Record<string, unknown> }[] = [];
    const res = {
      cookie: (name: string, value: string, options: Record<string, unknown>) =>
        set.push({ name, value, options }),
      clearCookie: (name: string, options: Record<string, unknown>) =>
        cleared.push({ name, options }),
    } as unknown as Response;
    return { cookies, res, set, cleared };
  }

  it("sets both cookies httpOnly, SameSite=Lax, with the right paths and lifetimes", () => {
    const { cookies, res, set } = setup(false);
    cookies.set(res, { accessToken: "AT", refreshToken: "RT" });
    const at = set.find((c) => c.name === ACCESS_COOKIE);
    const rt = set.find((c) => c.name === REFRESH_COOKIE);
    expect(at).toMatchObject({
      value: "AT",
      options: { httpOnly: true, sameSite: "lax", path: "/", maxAge: ACCESS_TTL_SECONDS * 1000 },
    });
    expect(rt).toMatchObject({
      value: "RT",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: REFRESH_COOKIE_PATH,
        maxAge: REFRESH_TTL_MS,
      },
    });
    expect(REFRESH_COOKIE_PATH).toBe("/api/v1/auth");
  });

  it("never sets a Domain, so cookies belong to the exact host", () => {
    const { cookies, res, set } = setup(true);
    cookies.set(res, { accessToken: "AT", refreshToken: "RT" });
    for (const c of set) expect(c.options).not.toHaveProperty("domain");
  });

  it("marks cookies Secure exactly when COOKIE_SECURE is on", () => {
    const on = setup(true);
    on.cookies.set(on.res, { accessToken: "AT", refreshToken: "RT" });
    expect(on.set.every((c) => c.options["secure"] === true)).toBe(true);

    const off = setup(false);
    off.cookies.set(off.res, { accessToken: "AT", refreshToken: "RT" });
    expect(off.set.every((c) => c.options["secure"] === false)).toBe(true);
  });

  it("clears both cookies with the same path and attributes they were set with", () => {
    const { cookies, res, set, cleared } = setup(true);
    cookies.set(res, { accessToken: "AT", refreshToken: "RT" });
    cookies.clear(res);
    for (const name of [ACCESS_COOKIE, REFRESH_COOKIE]) {
      const original = set.find((c) => c.name === name)?.options;
      const clearing = cleared.find((c) => c.name === name)?.options;
      expect(clearing).toMatchObject({
        path: original?.["path"],
        httpOnly: true,
        secure: true,
        sameSite: "lax",
      });
    }
  });
});

describe("SessionCleanup", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const configFor = (nodeEnv: string) =>
    ({ get: () => nodeEnv }) as unknown as ConfigService<Env, true>;

  it("starts no timers in tests", () => {
    const sessions = { deleteExpired: jest.fn() };
    const cleanup = new SessionCleanup(
      sessions as unknown as SessionsService,
      { deleteExpired: jest.fn().mockResolvedValue(0) } as unknown as PasswordResetService,
      configFor("test"),
    );
    cleanup.onModuleInit();
    jest.advanceTimersByTime(CLEANUP_INTERVAL_MS * 3);
    expect(sessions.deleteExpired).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });

  it("outside tests: runs a minute after start, then every hour, and stops on shutdown", async () => {
    const sessions = { deleteExpired: jest.fn().mockResolvedValue(0) };
    const cleanup = new SessionCleanup(
      sessions as unknown as SessionsService,
      { deleteExpired: jest.fn().mockResolvedValue(0) } as unknown as PasswordResetService,
      configFor("production"),
    );
    cleanup.onModuleInit();

    await jest.advanceTimersByTimeAsync(CLEANUP_FIRST_RUN_MS - 1);
    expect(sessions.deleteExpired).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(sessions.deleteExpired).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(CLEANUP_INTERVAL_MS);
    expect(sessions.deleteExpired).toHaveBeenCalledTimes(2);

    cleanup.onModuleDestroy();
    expect(jest.getTimerCount()).toBe(0);
    await jest.advanceTimersByTimeAsync(CLEANUP_INTERVAL_MS * 2);
    expect(sessions.deleteExpired).toHaveBeenCalledTimes(2);
  });

  it("shutting down before the first run cancels it", async () => {
    const sessions = { deleteExpired: jest.fn().mockResolvedValue(0) };
    const cleanup = new SessionCleanup(
      sessions as unknown as SessionsService,
      { deleteExpired: jest.fn().mockResolvedValue(0) } as unknown as PasswordResetService,
      configFor("development"),
    );
    cleanup.onModuleInit();
    cleanup.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(CLEANUP_FIRST_RUN_MS * 2);
    expect(sessions.deleteExpired).not.toHaveBeenCalled();
  });

  it("a failing run is swallowed (logged) and does not stop later runs", async () => {
    const sessions = {
      deleteExpired: jest.fn().mockRejectedValueOnce(new Error("db down")).mockResolvedValue(3),
    };
    const cleanup = new SessionCleanup(
      sessions as unknown as SessionsService,
      { deleteExpired: jest.fn().mockResolvedValue(0) } as unknown as PasswordResetService,
      configFor("production"),
    );
    await expect(cleanup.run()).resolves.toBeUndefined();
    await expect(cleanup.run()).resolves.toBeUndefined();
    expect(sessions.deleteExpired).toHaveBeenCalledTimes(2);
  });
});

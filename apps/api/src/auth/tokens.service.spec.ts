import { createHmac } from "node:crypto";

import { JwtService } from "@nestjs/jwt";

import { ACCESS_TTL_SECONDS, JWT_AUDIENCE, JWT_ISSUER } from "./auth.constants";
import { TokensService } from "./tokens.service";

const SECRET = "test-only-secret-value-that-is-long-enough-1234";
const PARENT_ID = "0b6c8c6e-6a43-4b7e-9d52-1c1f0d2f6a11";
const SESSION_ID = "5f1d2c3b-aaaa-4bbb-8ccc-0123456789ab";

function makeJwt(secret = SECRET): JwtService {
  return new JwtService({
    secret,
    signOptions: {
      algorithm: "HS256",
      expiresIn: ACCESS_TTL_SECONDS,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    },
  });
}

const tokens = new TokensService(makeJwt());

const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** Builds a token by hand, to test shapes the real signer would never produce. */
function craft(header: object, payload: object, secret = SECRET, signWith = "sha256"): string {
  const body = `${b64(header)}.${b64(payload)}`;
  return `${body}.${createHmac(signWith, secret).update(body).digest("base64url")}`;
}

const now = () => Math.floor(Date.now() / 1000);
const goodPayload = () => ({
  sub: PARENT_ID,
  sid: SESSION_ID,
  typ: "access",
  iss: JWT_ISSUER,
  aud: JWT_AUDIENCE,
  iat: now(),
  exp: now() + 600,
});

describe("TokensService: access tokens", () => {
  it("round-trips the parent id", async () => {
    const token = await tokens.signAccessToken(PARENT_ID, SESSION_ID);
    await expect(tokens.verifyAccessToken(token)).resolves.toEqual({
      parentId: PARENT_ID,
      sessionId: SESSION_ID,
    });
  });

  it("expires after 15 minutes and carries issuer, audience and type", async () => {
    const claims = makeJwt().decode(await tokens.signAccessToken(PARENT_ID, SESSION_ID)) as Record<
      string,
      unknown
    >;
    expect(ACCESS_TTL_SECONDS).toBe(900);
    expect((claims["exp"] as number) - (claims["iat"] as number)).toBe(900);
    expect(claims).toMatchObject({
      sub: PARENT_ID,
      typ: "access",
      iss: JWT_ISSUER,
      aud: JWT_AUDIENCE,
    });
  });

  it("carries nothing but the parent id (no email, name or password data)", async () => {
    const claims = makeJwt().decode(await tokens.signAccessToken(PARENT_ID, SESSION_ID)) as Record<
      string,
      unknown
    >;
    expect(Object.keys(claims).sort()).toEqual(["aud", "exp", "iat", "iss", "sid", "sub", "typ"]);
  });

  it("accepts a hand-built token with the same shape (so the checks below are meaningful)", async () => {
    const token = craft({ alg: "HS256", typ: "JWT" }, goodPayload());
    await expect(tokens.verifyAccessToken(token)).resolves.toEqual({
      parentId: PARENT_ID,
      sessionId: SESSION_ID,
    });
  });

  it("rejects an expired token", async () => {
    const token = craft(
      { alg: "HS256", typ: "JWT" },
      { ...goodPayload(), exp: now() - 10, iat: now() - 910 },
    );
    await expect(tokens.verifyAccessToken(token)).resolves.toBeNull();
  });

  it("rejects a token signed with a different secret", async () => {
    const token = craft(
      { alg: "HS256", typ: "JWT" },
      goodPayload(),
      "another-secret-of-sufficient-length-5678",
    );
    await expect(tokens.verifyAccessToken(token)).resolves.toBeNull();
  });

  it('rejects the "none" algorithm (an unsigned token)', async () => {
    const unsigned = `${b64({ alg: "none", typ: "JWT" })}.${b64(goodPayload())}.`;
    await expect(tokens.verifyAccessToken(unsigned)).resolves.toBeNull();
  });

  it("rejects another algorithm even with the right secret (algorithm is pinned to HS256)", async () => {
    const token = craft({ alg: "HS512", typ: "JWT" }, goodPayload(), SECRET, "sha512");
    await expect(tokens.verifyAccessToken(token)).resolves.toBeNull();
  });

  it("rejects a tampered payload", async () => {
    const [header, , signature] = (await tokens.signAccessToken(PARENT_ID, SESSION_ID)).split(".");
    const forged = `${header}.${b64({ ...goodPayload(), sub: "11111111-1111-1111-1111-111111111111" })}.${signature}`;
    await expect(tokens.verifyAccessToken(forged)).resolves.toBeNull();
  });

  it.each([
    ["wrong issuer", { iss: "someone-else" }],
    ["wrong audience", { aud: "another-app" }],
    ["not an access token", { typ: "refresh" }],
    ["no type", { typ: undefined }],
    ["no subject", { sub: undefined }],
    ["no session id", { sid: undefined }],
    ["empty session id", { sid: "" }],
    ["empty subject", { sub: "" }],
    ["numeric subject", { sub: 12345 }],
  ])("rejects a token with %s", async (_name, override) => {
    const token = craft({ alg: "HS256", typ: "JWT" }, { ...goodPayload(), ...override });
    await expect(tokens.verifyAccessToken(token)).resolves.toBeNull();
  });

  it.each(["", "garbage", "a.b.c", "....", "Bearer abc", " ", "\u0000"])(
    "rejects the non-token %p without throwing",
    async (value) => {
      await expect(tokens.verifyAccessToken(value)).resolves.toBeNull();
    },
  );
});

describe("TokensService: refresh tokens", () => {
  it("are 256 random bits, URL-safe, and different every time", () => {
    const a = tokens.generateRefreshToken();
    const b = tokens.generateRefreshToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/); // 32 bytes in base64url
    expect(a).not.toBe(b);
    expect(new Set(Array.from({ length: 200 }, () => tokens.generateRefreshToken())).size).toBe(
      200,
    );
  });

  it("are stored as a SHA-256 hash: stable, 64 hex characters, and not the token", () => {
    const token = tokens.generateRefreshToken();
    const hash = tokens.hashToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(tokens.hashToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
    expect(tokens.hashToken(`${token}x`)).not.toBe(hash);
  });
});

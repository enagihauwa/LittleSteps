import { createHash, randomBytes } from "node:crypto";

import { Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";

import { JWT_AUDIENCE, JWT_ISSUER } from "./auth.constants";

interface AccessClaims {
  sub: string;
  /** The login session (refresh family) this token belongs to. */
  sid: string;
  typ: "access";
}

/**
 * Access tokens (short JWTs) and refresh tokens (random values that are only ever stored hashed).
 * Pure token logic: no database, no cookies, no HTTP.
 */
@Injectable()
export class TokensService {
  constructor(private readonly jwt: JwtService) {}

  /** A signed access token for the parent (15 minutes, see JwtModule options in AuthModule). */
  signAccessToken(parentId: string, sessionId: string): Promise<string> {
    const claims: AccessClaims = { sub: parentId, sid: sessionId, typ: "access" };
    return this.jwt.signAsync(claims);
  }

  /**
   * The parent id inside a valid access token, or null for anything else: expired, tampered,
   * signed with another key, wrong algorithm (including "none"), wrong issuer or audience, or not
   * an access token. Never throws.
   */
  async verifyAccessToken(token: string): Promise<{ parentId: string; sessionId: string } | null> {
    try {
      const claims = await this.jwt.verifyAsync<Partial<AccessClaims>>(token, {
        algorithms: ["HS256"],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      });
      if (
        claims.typ !== "access" ||
        typeof claims.sub !== "string" ||
        claims.sub === "" ||
        typeof claims.sid !== "string" ||
        claims.sid === ""
      ) {
        return null;
      }
      return { parentId: claims.sub, sessionId: claims.sid };
    } catch {
      return null;
    }
  }

  /** 256 random bits, URL-safe. Used for refresh tokens and reset links: only the hash is stored. */
  generateOpaqueToken(): string {
    return randomBytes(32).toString("base64url");
  }

  generateRefreshToken(): string {
    return this.generateOpaqueToken();
  }

  /** SHA-256 hex. Enough for a high-entropy random token (no salt or slow hash needed). */
  hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}

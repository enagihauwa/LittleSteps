import { randomUUID } from "node:crypto";

import { Injectable } from "@nestjs/common";

import { PrismaService } from "../prisma/prisma.service";
import { REFRESH_TTL_MS } from "./auth.constants";
import { TokensService } from "./tokens.service";

export interface IssuedRefreshToken {
  /** The session family this token belongs to (also carried in the access token). */
  familyId: string;
  /** The value for the cookie. Not stored anywhere on the server. */
  token: string;
  expiresAt: Date;
}

export type RotationResult =
  | { status: "ok"; parentId: string; familyId: string; refresh: IssuedRefreshToken }
  /** Unknown token, or expired. */
  | { status: "invalid" }
  /** An already-used token came back: the whole family was revoked. */
  | { status: "reused" };

/**
 * Refresh sessions. A "family" is one login's chain of rotating tokens: every refresh retires the
 * token used and issues the next one in the same family. If a retired token is ever presented
 * again, someone has a copy of it, so the whole family is revoked and the parent must log in again.
 */
@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
  ) {}

  /** Starts a new session (a new family) at login or registration. */
  start(parentId: string): Promise<IssuedRefreshToken> {
    return this.issue(parentId, randomUUID());
  }

  private async issue(
    parentId: string,
    familyId: string,
    db: Pick<PrismaService, "refreshSession"> = this.prisma,
  ): Promise<IssuedRefreshToken> {
    const token = this.tokens.generateRefreshToken();
    const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);
    await db.refreshSession.create({
      data: { parentId, familyId, tokenHash: this.tokens.hashToken(token), expiresAt },
    });
    return { token, expiresAt, familyId };
  }

  /**
   * Exchanges a refresh token for the next one. The old token is retired in a single conditional
   * update, so two simultaneous requests with the same token cannot both succeed: the loser looks
   * exactly like a reused token and revokes the family (strict by design; see ADR-039).
   */
  async rotate(token: string): Promise<RotationResult> {
    const session = await this.prisma.refreshSession.findUnique({
      where: { tokenHash: this.tokens.hashToken(token) },
    });
    if (!session) return { status: "invalid" };

    if (session.revokedAt) {
      await this.revokeFamily(session.familyId);
      return { status: "reused" };
    }
    if (session.expiresAt.getTime() <= Date.now()) return { status: "invalid" };

    // Retiring the old token and issuing the next one is ONE transaction. A second request with the
    // same token waits on the row until the first commits, then finds it retired and revokes the
    // whole family, which by then includes the new token. (Done in two steps, the loser's revoke
    // could run before the winner stored its token and leave the winner a live session.)
    const refresh = await this.prisma.$transaction(async (tx) => {
      const retired = await tx.refreshSession.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (retired.count !== 1) return null;
      return this.issue(session.parentId, session.familyId, tx); // sliding expiry
    });
    if (!refresh) {
      await this.revokeFamily(session.familyId);
      return { status: "reused" };
    }
    return { status: "ok", parentId: session.parentId, familyId: session.familyId, refresh };
  }

  /** Logout: ends the session this token belongs to. Unknown tokens are ignored. */
  async revokeByToken(token: string): Promise<void> {
    const session = await this.prisma.refreshSession.findUnique({
      where: { tokenHash: this.tokens.hashToken(token) },
      select: { familyId: true },
    });
    if (session) await this.revokeFamily(session.familyId);
  }

  /** Ends every session of a parent (password change, account deletion). */
  async revokeAllForParent(parentId: string): Promise<void> {
    await this.prisma.refreshSession.deleteMany({ where: { parentId } });
  }

  /** Ends every session of a parent except one family (password change keeps the current login). */
  async revokeOthers(parentId: string, keepFamilyId: string): Promise<void> {
    await this.prisma.refreshSession.deleteMany({
      where: { parentId, familyId: { not: keepFamilyId } },
    });
  }

  /**
   * Ending a session removes its rows (the privacy notice says sign-in details are removed on
   * logout, TKT-081). A token from a removed session is then simply unknown, which is refused
   * just the same.
   */
  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshSession.deleteMany({ where: { familyId } });
  }

  /**
   * Deletes sessions whose 30 days are over. A retired token of a session still in use is KEPT
   * until then: it is how a stolen, already-used token is recognised. Returns how many rows were
   * removed.
   */
  async deleteExpired(now: Date = new Date()): Promise<number> {
    const result = await this.prisma.refreshSession.deleteMany({
      where: { expiresAt: { lt: now } },
    });
    return result.count;
  }
}

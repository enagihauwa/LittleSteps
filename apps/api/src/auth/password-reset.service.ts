import { passwordWeakness } from "@littlesteps/shared";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { ValidationFailedException } from "../common/filters/all-exceptions.filter";
import type { Env } from "../config/env.schema";
import { MailService } from "../mail/mail.service";
import { passwordChangedEmail, passwordResetEmail } from "../mail/templates";
import { PrismaService } from "../prisma/prisma.service";
import { LoginBackoff } from "./login-backoff.service";
import { PasswordHasher } from "./password-hasher.service";
import { TokensService } from "./tokens.service";

export const PASSWORD_RESET_TTL_MINUTES = 30;
const TTL_MS = PASSWORD_RESET_TTL_MINUTES * 60_000;
/** A second request for the same account within this time sends nothing (no email flooding). */
export const RESET_COOLDOWN_MS = 60_000;

export const INVALID_LINK_MESSAGE =
  "This reset link is not valid or has expired. Please ask for a new one.";

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);
  private readonly webBase: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
    private readonly hasher: PasswordHasher,
    private readonly backoff: LoginBackoff,
    private readonly mail: MailService,
    config: ConfigService<Env, true>,
  ) {
    this.webBase = config.get("WEB_BASE_URL", { infer: true }).replace(/\/+$/, "");
  }

  /**
   * Emails a reset link if the address belongs to an account. The caller always answers 202 the
   * same way, whether or not it does, and the email is sent in the background so a slow mail
   * server cannot reveal which addresses exist. Only the newest unused link works.
   */
  async request(email: string): Promise<void> {
    const token = this.tokens.generateOpaqueToken(); // made either way: the same work for every address
    const tokenHash = this.tokens.hashToken(token);

    const parent = await this.prisma.parent.findUnique({
      where: { email },
      select: { id: true, email: true },
    });
    if (!parent) return;

    const now = Date.now();
    const recent = await this.prisma.passwordResetToken.findFirst({
      where: {
        parentId: parent.id,
        usedAt: null,
        createdAt: { gt: new Date(now - RESET_COOLDOWN_MS) },
      },
      select: { id: true },
    });
    if (recent) return;

    await this.prisma.$transaction([
      this.prisma.passwordResetToken.deleteMany({ where: { parentId: parent.id, usedAt: null } }),
      this.prisma.passwordResetToken.create({
        data: { parentId: parent.id, tokenHash, expiresAt: new Date(now + TTL_MS) },
      }),
    ]);

    const message = passwordResetEmail({
      to: parent.email,
      link: `${this.webBase}/reset-password#token=${token}`,
      expiresInMinutes: PASSWORD_RESET_TTL_MINUTES,
    });
    void this.mail.send(message).catch(() => {
      // Never log the address or the link.
      this.logger.warn("A password reset email could not be sent");
    });
  }

  /**
   * Sets a new password from an emailed link, once. A wrong, used or expired link is always the
   * same message. A weak new password is refused WITHOUT using up the link so it can be retried.
   * On success every session of the parent ends and any sign-in pause is lifted.
   */
  async confirm(token: string, newPassword: string): Promise<void> {
    const invalid = () =>
      new ValidationFailedException([{ field: "token", message: INVALID_LINK_MESSAGE }]);

    const row = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: this.tokens.hashToken(token) },
      include: { parent: { select: { email: true, displayName: true } } },
    });
    if (!row || row.usedAt || row.expiresAt.getTime() <= Date.now()) throw invalid();

    const problem = passwordWeakness(newPassword, {
      email: row.parent.email,
      displayName: row.parent.displayName,
    });
    if (problem) throw new ValidationFailedException([{ field: "newPassword", message: problem }]);

    const passwordHash = await this.hasher.hash(newPassword);
    const claimed = await this.prisma.$transaction(async (tx) => {
      // One conditional update: of two simultaneous uses, only one can win.
      const won = await tx.passwordResetToken.updateMany({
        where: { id: row.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (won.count !== 1) return false;
      await tx.parent.update({ where: { id: row.parentId }, data: { passwordHash } });
      await tx.refreshSession.deleteMany({ where: { parentId: row.parentId } });
      await tx.passwordResetToken.deleteMany({ where: { parentId: row.parentId, usedAt: null } });
      return true;
    });
    if (!claimed) throw invalid();
    this.backoff.succeeded(row.parent.email);
    void this.mail.send(passwordChangedEmail({ to: row.parent.email })).catch(() => {
      this.logger.warn("A password changed email could not be sent");
    });
  }

  /** Throws away the parent's unused links (the password was changed another way). */
  async cancelLinks(parentId: string): Promise<void> {
    await this.prisma.passwordResetToken.deleteMany({ where: { parentId, usedAt: null } });
  }

  /** Housekeeping: removes links that have expired. Returns how many. */
  async deleteExpired(now: Date = new Date()): Promise<number> {
    const result = await this.prisma.passwordResetToken.deleteMany({
      where: { expiresAt: { lt: now } },
    });
    return result.count;
  }
}

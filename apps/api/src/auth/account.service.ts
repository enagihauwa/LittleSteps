import { passwordWeakness } from "@littlesteps/shared";
import { ForbiddenException, Injectable, Logger, UnauthorizedException } from "@nestjs/common";

import { ValidationFailedException } from "../common/filters/all-exceptions.filter";
import { MailService } from "../mail/mail.service";
import { passwordChangedEmail } from "../mail/templates";
import type { ParentDto } from "../users/parent.dto";
import { UsersService } from "../users/users.service";
import { LoginBackoff } from "./login-backoff.service";
import { PasswordHasher } from "./password-hasher.service";
import { PasswordResetService } from "./password-reset.service";
import { SessionsService } from "./sessions.service";

/** Wrong password on a sensitive action. 403, not 401: a 401 would make the web app try to refresh. */
export const WRONG_PASSWORD_MESSAGE = "Incorrect password";

/** The signed-in parent managing their own account. */
@Injectable()
export class AccountService {
  constructor(
    private readonly users: UsersService,
    private readonly hasher: PasswordHasher,
    private readonly sessions: SessionsService,
    private readonly backoff: LoginBackoff,
    private readonly passwordReset: PasswordResetService,
    private readonly mail: MailService,
  ) {}

  private readonly logger = new Logger(AccountService.name);

  /** A valid token can outlive its account for up to 15 minutes; treat that as logged out. */
  private notLoggedIn(): UnauthorizedException {
    return new UnauthorizedException({ message: "Please log in", code: "UNAUTHENTICATED" });
  }

  async get(parentId: string): Promise<ParentDto> {
    const parent = await this.users.findById(parentId);
    if (!parent) throw this.notLoggedIn();
    return parent;
  }

  async update(
    parentId: string,
    data: { displayName?: string; breakReminderMinutes?: number | null },
  ): Promise<ParentDto> {
    await this.get(parentId);
    return Object.keys(data).length === 0
      ? this.get(parentId)
      : this.users.updateProfile(parentId, data);
  }

  /**
   * Re-checks the password for a sensitive action. It shares the login backoff, so a stolen
   * session cannot be used to guess the password quickly. Returns the verified parent.
   */
  async confirmPassword(parentId: string, password: string) {
    const parent = await this.users.findByIdWithHash(parentId);
    if (!parent) throw this.notLoggedIn();
    this.backoff.begin(parent.email);
    if (!(await this.hasher.verify(parent.passwordHash, password))) {
      throw new ForbiddenException({
        message: WRONG_PASSWORD_MESSAGE,
        code: "INVALID_CREDENTIALS",
      });
    }
    this.backoff.succeeded(parent.email);
    return parent;
  }

  /**
   * Changes the password and ends every other session; the current one stays signed in. A reset
   * link asked for earlier stops working too: whoever holds it must not undo this change.
   */
  async changePassword(
    parentId: string,
    input: { currentPassword: string; newPassword: string },
    currentSessionId: string,
  ): Promise<void> {
    const parent = await this.confirmPassword(parentId, input.currentPassword);
    const problem =
      input.newPassword === input.currentPassword
        ? "Choose a different password from your current one."
        : passwordWeakness(input.newPassword, {
            email: parent.email,
            displayName: parent.displayName,
          });
    if (problem) throw new ValidationFailedException([{ field: "newPassword", message: problem }]);

    await this.users.updatePasswordHash(parentId, await this.hasher.hash(input.newPassword));
    await this.passwordReset.cancelLinks(parentId);
    await this.sessions.revokeOthers(parentId, currentSessionId);
    void this.mail.send(passwordChangedEmail({ to: parent.email })).catch(() => {
      this.logger.warn("A password changed email could not be sent"); // never the address
    });
  }

  /** Erases the parent and everything that belongs to them (the database cascades). */
  async deleteAccount(parentId: string, password: string): Promise<void> {
    await this.confirmPassword(parentId, password);
    await this.users.deleteParent(parentId);
  }
}

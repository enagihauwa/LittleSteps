import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";

import { ValidationFailedException } from "../common/filters/all-exceptions.filter";
import { consentRecordsFor, staleConsentFields } from "../consent/consent";
import type { ParentDto } from "../users/parent.dto";
import { EmailAlreadyRegisteredError, UsersService } from "../users/users.service";
import type { LoginDto } from "./dto/login.dto";
import type { RegisterDto } from "./dto/register.dto";
import { LoginBackoff } from "./login-backoff.service";
import { PasswordHasher } from "./password-hasher.service";
import { SessionsService } from "./sessions.service";
import { TokensService } from "./tokens.service";

/**
 * Decision (ADR-038): a duplicate email returns 409 with a message that does not say which
 * field clashed or confirm an account exists beyond what the status itself shows. This leaks
 * that an email is registered, which is accepted for usability (a parent who forgot they have an
 * account needs to be told) and limited by rate limiting (TKT-024). The web app turns it into
 * "log in or reset your password".
 */
export const DUPLICATE_EMAIL_MESSAGE = "We could not create an account with those details";

/** The same message for an unknown email and a wrong password, so a login cannot be used to find accounts. */
export const INVALID_CREDENTIALS_MESSAGE = "Incorrect email or password";

/** The values for the two session cookies. Never put in a response body. */
export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export interface SignedIn {
  parent: ParentDto;
  session: SessionTokens;
}

@Injectable()
export class AuthService {
  /** Hashed once, lazily, with today's settings: what a login for an unknown email checks against. */
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly users: UsersService,
    private readonly hasher: PasswordHasher,
    private readonly sessions: SessionsService,
    private readonly tokens: TokensService,
    private readonly backoff: LoginBackoff,
  ) {}

  /**
   * Creates a parent account and signs them in. The password is hashed first, every time, even
   * when the email is already taken, so the response time does not reveal whether it was. The
   * plain password is never stored, logged or returned. Consent is validated by the DTO; storing
   * it is TKT-027.
   */
  async register(dto: RegisterDto): Promise<SignedIn> {
    const stale = staleConsentFields(dto.consent);
    if (stale.length > 0) {
      throw new ValidationFailedException(
        stale.map((field) => ({
          field,
          message: "This policy has been updated. Please read the latest version and try again.",
        })),
      );
    }
    const passwordHash = await this.hasher.hash(dto.password);
    let parent: ParentDto;
    try {
      parent = await this.users.createParent({
        email: dto.email,
        passwordHash,
        displayName: dto.displayName,
        consents: consentRecordsFor(dto.consent),
      });
    } catch (error) {
      if (error instanceof EmailAlreadyRegisteredError) {
        throw new ConflictException({ message: DUPLICATE_EMAIL_MESSAGE, code: "CONFLICT" });
      }
      throw error;
    }
    return { parent, session: await this.openSession(parent.id) };
  }

  /**
   * Checks the email and password and starts a session. An unknown email still goes through a full
   * password check against a dummy hash, so the answer takes the same time as a wrong password and
   * both fail with the same message.
   */
  async login(dto: LoginDto): Promise<SignedIn> {
    // Counts this attempt for the email, or answers 429 while the email is paused.
    this.backoff.begin(dto.email);

    const found = await this.users.findForLogin(dto.email);
    const matches = await this.hasher.verify(
      found?.passwordHash ?? (await this.getDummyHash()),
      dto.password,
    );
    if (!found || !matches) {
      throw new UnauthorizedException({
        message: INVALID_CREDENTIALS_MESSAGE,
        code: "INVALID_CREDENTIALS",
      });
    }

    this.backoff.succeeded(dto.email);
    await this.upgradeHashIfWeak(found.id, found.passwordHash, dto.password);

    const { passwordHash: _hash, ...parent } = found;
    return { parent, session: await this.openSession(found.id) };
  }

  /** Swaps a retired refresh token for the next one and a fresh access token. */
  async refresh(refreshToken: string | undefined): Promise<SessionTokens> {
    const result = refreshToken ? await this.sessions.rotate(refreshToken) : undefined;
    if (result?.status !== "ok") {
      throw new UnauthorizedException({ message: "Please log in again", code: "UNAUTHENTICATED" });
    }
    return {
      accessToken: await this.tokens.signAccessToken(result.parentId, result.familyId),
      refreshToken: result.refresh.token,
    };
  }

  /** Ends the session. Safe to call without a session (it just does nothing). */
  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.sessions.revokeByToken(refreshToken);
  }

  private async openSession(parentId: string): Promise<SessionTokens> {
    const refresh = await this.sessions.start(parentId);
    const accessToken = await this.tokens.signAccessToken(parentId, refresh.familyId);
    return { accessToken, refreshToken: refresh.token };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.hasher.hash("a-password-nobody-has-chosen");
    return this.dummyHash;
  }

  /** After a successful login, re-hash with today's settings if the stored hash is older/weaker. */
  private async upgradeHashIfWeak(
    parentId: string,
    storedHash: string,
    password: string,
  ): Promise<void> {
    if (!this.hasher.needsRehash(storedHash)) return;
    try {
      await this.users.updatePasswordHash(parentId, await this.hasher.hash(password));
    } catch {
      // Not worth failing a correct login over; it is tried again next time.
    }
  }
}

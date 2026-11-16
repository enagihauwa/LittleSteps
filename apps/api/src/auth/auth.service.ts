import { ConflictException, Injectable } from "@nestjs/common";

import type { ParentDto } from "../users/parent.dto";
import { EmailAlreadyRegisteredError, UsersService } from "../users/users.service";
import type { RegisterDto } from "./dto/register.dto";
import { PasswordHasher } from "./password-hasher.service";

/**
 * Decision (ADR-038): a duplicate email returns 409 with a message that does not say which
 * field clashed or confirm an account exists beyond what the status itself shows. This leaks
 * that an email is registered, which is accepted for usability (a parent who forgot they have an
 * account needs to be told) and limited by rate limiting (TKT-024). The web app turns it into
 * "log in or reset your password".
 */
export const DUPLICATE_EMAIL_MESSAGE = "We could not create an account with those details";

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly hasher: PasswordHasher,
  ) {}

  /**
   * Creates a parent account. The password is hashed first, every time, even when the email is
   * already taken, so the response time does not reveal whether it was. The plain password is
   * never stored, logged or returned. Consent is validated by the DTO; storing it is TKT-027.
   */
  async register(dto: RegisterDto): Promise<ParentDto> {
    const passwordHash = await this.hasher.hash(dto.password);
    try {
      return await this.users.createParent({
        email: dto.email,
        passwordHash,
        displayName: dto.displayName,
      });
    } catch (error) {
      if (error instanceof EmailAlreadyRegisteredError) {
        throw new ConflictException({ message: DUPLICATE_EMAIL_MESSAGE, code: "CONFLICT" });
      }
      throw error;
    }
  }
}

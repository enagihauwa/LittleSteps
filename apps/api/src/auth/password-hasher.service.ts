import { Injectable } from "@nestjs/common";
import * as argon2 from "argon2";

/**
 * Argon2id at the OWASP minimum settings (docs/SECURITY.md section 4): 19 MiB of memory,
 * 2 passes, 1 lane. About 70 ms per hash on the development machine, so a login is not slow but
 * guessing at scale is expensive. The settings are stored inside every hash, so they can be raised
 * later and old hashes still verify (`needsRehash` tells a login when to upgrade one).
 */
export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456, // KiB
  timeCost: 2,
  parallelism: 1,
} as const;

/** The only place passwords are hashed or checked. Never logs, never returns the password. */
@Injectable()
export class PasswordHasher {
  hash(password: string): Promise<string> {
    return argon2.hash(password, ARGON2_OPTIONS);
  }

  /** True only for a matching password. A malformed or unknown hash is a non-match, not an error. */
  async verify(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }

  /** True when a stored hash uses weaker settings than today's (re-hash on next successful login). */
  needsRehash(hash: string): boolean {
    try {
      return argon2.needsRehash(hash, ARGON2_OPTIONS);
    } catch {
      return true;
    }
  }
}

import { createHash } from "node:crypto";

import { Injectable } from "@nestjs/common";

import { RateLimitedException } from "../common/filters/all-exceptions.filter";

/** Attempts allowed for one email before it is paused, and how the pause grows. */
export const BACKOFF = {
  /** The 5th attempt is still processed; the next ones wait. */
  freeAttempts: 5,
  firstDelayMs: 30_000,
  maxDelayMs: 15 * 60_000,
  /** Counters are forgotten after this long without any attempt. */
  forgetAfterMs: 30 * 60_000,
  /** At most this many emails are tracked, so memory stays bounded. */
  maxEntries: 10_000,
} as const;

export const TOO_MANY_LOGIN_ATTEMPTS =
  "Too many sign-in attempts. Please wait a few minutes and try again.";

interface Entry {
  attempts: number;
  lastAttemptAt: number;
  blockedUntil: number;
}

/**
 * Slows down password guessing against one account from many addresses, which a per-IP limit
 * cannot see. After 5 attempts for the same email, further attempts are refused for 30 seconds,
 * then 1, 2, 4, 8 minutes, up to 15. A successful login clears the count.
 *
 *  - It treats unknown and known emails identically, so it cannot be used to find accounts.
 *  - An attempt is counted when it starts, not when it fails, so a burst of parallel guesses
 *    cannot slip past before the first one is recorded.
 *  - Refused attempts do not extend the pause, so an attacker cannot keep a parent locked out
 *    by hammering (the pause is at most 15 minutes in any case).
 *  - Emails are only ever held as SHA-256 hashes, in memory, never logged.
 *
 * Limits (ADR-040): the counters live in this process, so they reset on restart and are not shared
 * between several API servers. Fine for one server; move to the database or Redis before scaling out.
 */
@Injectable()
export class LoginBackoff {
  private readonly entries = new Map<string, Entry>();
  /** Replaceable in tests. */
  now: () => number = () => Date.now();

  private key(email: string): string {
    return createHash("sha256").update(email).digest("hex");
  }

  /** Call at the start of a login. Throws 429 (with Retry-After) while the email is paused. */
  begin(email: string): void {
    const now = this.now();
    const key = this.key(email);
    let entry = this.entries.get(key);

    if (entry && now - entry.lastAttemptAt > BACKOFF.forgetAfterMs) {
      this.entries.delete(key);
      entry = undefined;
    }

    if (entry && entry.blockedUntil > now) {
      throw new RateLimitedException(
        Math.ceil((entry.blockedUntil - now) / 1000),
        TOO_MANY_LOGIN_ATTEMPTS,
      );
    }

    if (!entry) {
      this.makeRoom(now);
      entry = { attempts: 0, lastAttemptAt: now, blockedUntil: 0 };
      this.entries.set(key, entry);
    }
    entry.attempts += 1;
    entry.lastAttemptAt = now;
    if (entry.attempts >= BACKOFF.freeAttempts) {
      const steps = entry.attempts - BACKOFF.freeAttempts;
      entry.blockedUntil =
        now + Math.min(BACKOFF.firstDelayMs * 2 ** Math.min(steps, 20), BACKOFF.maxDelayMs);
    }
  }

  /** Call after a correct password: forgets the failures. */
  succeeded(email: string): void {
    this.entries.delete(this.key(email));
  }

  /** How many emails are being tracked (for tests and monitoring). */
  get size(): number {
    return this.entries.size;
  }

  private makeRoom(now: number): void {
    if (this.entries.size < BACKOFF.maxEntries) return;
    for (const [key, entry] of this.entries) {
      if (now - entry.lastAttemptAt > BACKOFF.forgetAfterMs) this.entries.delete(key);
    }
    // Still full: drop the oldest entries (insertion order) until there is room.
    for (const key of this.entries.keys()) {
      if (this.entries.size < BACKOFF.maxEntries) break;
      this.entries.delete(key);
    }
  }
}

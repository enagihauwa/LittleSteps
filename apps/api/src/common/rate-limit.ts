import { Throttle } from "@nestjs/throttler";

/**
 * RATE_LIMIT_SCALE multiplies every limit. It is 1 in real use (and must be 1 in production, the
 * environment check enforces it); test suites raise it so hundreds of requests from one address
 * are not throttled, and the throttling tests set it back to 1. Read when each request arrives,
 * so a test can change it for one app.
 */
export function rateLimitScale(): number {
  const raw = Number(process.env["RATE_LIMIT_SCALE"] ?? "1");
  return Number.isFinite(raw) && raw >= 1 ? raw : 1;
}

/** A limit that follows RATE_LIMIT_SCALE (the throttler accepts a function for `limit`). */
export const scaledLimit = (base: number) => () => Math.max(1, Math.round(base * rateLimitScale()));

export const MINUTE_MS = 60_000;

/**
 * Per-IP limits for the endpoints a guesser or a bot would hammer, per minute. Each route has its
 * own counter. Reset-password endpoints use the same style when they arrive (TKT-026).
 *  - register: 5. Creating accounts is rare; a household behind one address rarely needs more.
 *  - login: 10. A person mistyping a password a few times stays well inside this.
 *  - refresh, logout: 30. The web app calls them automatically, so they are looser.
 */
export const AUTH_LIMITS = {
  register: 5,
  login: 10,
  refresh: 30,
  logout: 30,
  /** Changing a password or deleting an account: needs the current password, so keep guessing slow. */
  sensitive: 5,
  /** Asking for a reset email: each one is an email sent, so keep it low. */
  resetRequest: 5,
  resetConfirm: 10,
} as const;

export type AuthLimitName = keyof typeof AUTH_LIMITS;

/** `@AuthThrottle("login")`: the stricter limit for a sensitive route (429 with Retry-After). */
export const AuthThrottle = (name: AuthLimitName) =>
  Throttle({ default: { limit: scaledLimit(AUTH_LIMITS[name]), ttl: MINUTE_MS } });

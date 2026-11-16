/** Cookie names are the contract with the web app (docs/ARCHITECTURE.md section 5). */
export const ACCESS_COOKIE = "ls_at";
export const REFRESH_COOKIE = "ls_rt";

/** Access tokens are short-lived; the refresh token renews them. */
export const ACCESS_TTL_SECONDS = 15 * 60;
/** Refresh sessions slide: every refresh starts a new 30 days. */
export const REFRESH_TTL_DAYS = 30;
export const REFRESH_TTL_MS = REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000;

export const JWT_ISSUER = "littlesteps-api";
export const JWT_AUDIENCE = "littlesteps-web";

/**
 * State-changing requests must carry this header. A cross-site form or image cannot add custom
 * headers, so together with SameSite=Lax cookies this blocks CSRF (docs/ARCHITECTURE.md section 5).
 */
export const CLIENT_HEADER = "x-ls-client";
export const CLIENT_HEADER_VALUE = "web";

/** The refresh cookie is only ever sent to the auth endpoints. */
export const REFRESH_COOKIE_PATH = "/api/v1/auth";

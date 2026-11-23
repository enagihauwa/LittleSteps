/**
 * Security headers that are the same for every page (TKT-071). The Content Security Policy is
 * not here because it needs a fresh nonce per response: see `proxy.ts` and `lib/csp.ts`.
 */
export const SECURITY_HEADERS = [
  // Never reveal where a visitor came from beyond the site's own address.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The browser must trust the declared type of a file, not guess.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Older browsers that ignore `frame-ancestors`: do not allow the app to be framed.
  { key: "X-Frame-Options", value: "DENY" },
  // The app needs none of these browser powers, so they are switched off.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
] as const;

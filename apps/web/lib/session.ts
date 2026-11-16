import { ROUTES } from "./routes";

/** The access-token cookie set by the API. The web app only checks that it exists; the API decides. */
export const ACCESS_COOKIE = "ls_at";

/** The areas that need a login. Used by the proxy and by the `returnTo` allow-list. */
export const PROTECTED_PREFIXES = [
  ROUTES.dashboard,
  ROUTES.children,
  ROUTES.settings,
  ROUTES.play,
] as const;

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Where to send someone after logging in. Only paths inside the protected areas are accepted, so a
 * crafted link can never send a parent to another site (open redirect) or to a page that makes no
 * sense. Anything else becomes `fallback`.
 */
export function safeReturnTo(
  value: string | null | undefined,
  fallback: string = ROUTES.dashboard,
): string {
  if (!value || value.length > 300) return fallback;
  // Plain internal path (and an optional simple query) only: no scheme, host, backslash, encoded
  // slash or dot segments.
  if (!/^\/[A-Za-z0-9._~\-/]*(\?[A-Za-z0-9._~\-=&]*)?$/.test(value)) return fallback;
  const path = value.split("?")[0] ?? "";
  if (
    path.includes("//") ||
    path.split("/").some((segment) => segment === "." || segment === "..")
  ) {
    return fallback;
  }
  return isProtectedPath(path) ? value : fallback;
}

/** The login address that comes back to `returnTo` afterwards. */
export function loginUrl(returnTo?: string): string {
  const safe = safeReturnTo(returnTo, "");
  return safe ? `${ROUTES.login}?returnTo=${encodeURIComponent(safe)}` : ROUTES.login;
}

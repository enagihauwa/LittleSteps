/**
 * Same-origin API proxy (ADR-002): the browser only ever talks to the web app's own origin,
 * and Next.js forwards `/api/*` to the NestJS API. That keeps auth cookies first-party
 * (SameSite=Lax), needs no wide CORS, and keeps tokens out of JavaScript.
 *
 * Note: Next.js evaluates rewrites when the server starts / the app is built, so
 * API_PROXY_TARGET must be set in the environment of `next build` and `next start`.
 */
export const DEFAULT_API_PROXY_TARGET = "http://localhost:4800";

export interface ApiRewrite {
  source: string;
  destination: string;
}

/** Validates the target and returns it without a trailing slash. Throws on a malformed URL. */
export function normaliseApiTarget(raw: string | undefined): string {
  const value = (raw ?? DEFAULT_API_PROXY_TARGET).trim();
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`API_PROXY_TARGET must be an absolute http(s) URL, got: "${value}"`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`API_PROXY_TARGET must use http or https, got: "${url.protocol}"`);
  }
  return value.replace(/\/+$/, "");
}

export function buildApiRewrites(rawTarget: string | undefined): ApiRewrite[] {
  const target = normaliseApiTarget(rawTarget);
  return [{ source: "/api/:path*", destination: `${target}/api/:path*` }];
}

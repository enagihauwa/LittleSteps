import { type NextRequest, NextResponse } from "next/server";

import { buildCsp, makeNonce } from "@/lib/csp";
import { ACCESS_COOKIE, isProtectedPath, loginUrl } from "@/lib/session";

/**
 * Does two jobs for every page (Next.js 16 calls this file `proxy`; it used to be `middleware`):
 *
 * 1. Sends visitors without a session cookie from the parent and child areas to the login page,
 *    remembering where they were going. It only checks that the cookie exists: the API is the
 *    authority and rejects a bad or expired token (the app then handles that, see SessionWatcher).
 * 2. Gives each page a Content Security Policy with a fresh nonce (TKT-071, `lib/csp.ts`). The
 *    nonce is passed to Next.js in the request headers, which marks its scripts with it, so pages
 *    must be rendered per request (the root layout asks for that).
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isProtectedPath(pathname) && !request.cookies.has(ACCESS_COOKIE)) {
    return NextResponse.redirect(new URL(loginUrl(`${pathname}${search}`), request.url));
  }
  const csp = buildCsp({ nonce: makeNonce(), dev: process.env.NODE_ENV === "development" });
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

/**
 * Must be a literal (Next reads it at build time). Every page and no files: the API, Next's own
 * scripts and images, and anything with a file extension (audio, images, icons) are skipped, as
 * are link prefetches, which render nothing.
 */
export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|.*[.].*).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};

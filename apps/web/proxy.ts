import { type NextRequest, NextResponse } from "next/server";

import { ACCESS_COOKIE, loginUrl } from "@/lib/session";

/**
 * Sends visitors without a session cookie from the parent and child areas to the login page,
 * remembering where they were going. It only checks that the cookie exists: the API is the
 * authority and rejects a bad or expired token (the app then handles that, see SessionWatcher).
 * (Next.js 16 calls this file `proxy`; it used to be `middleware`.)
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(ACCESS_COOKIE)) return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  return NextResponse.redirect(new URL(loginUrl(`${pathname}${search}`), request.url));
}

/**
 * Must be literal values (Next reads them at build time). A test checks that they match
 * PROTECTED_PREFIXES in lib/session.ts; `:path*` also matches the area's own address.
 */
export const config = {
  matcher: ["/dashboard/:path*", "/children/:path*", "/settings/:path*", "/play/:path*"],
};

import type { Request } from "express";

import { REFRESH_COOKIE } from "./auth.constants";

/** The refresh token from the request's cookies, or undefined when absent or empty. */
export function refreshCookieOf(req: Request): string | undefined {
  const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[REFRESH_COOKIE];
  return typeof value === "string" && value !== "" ? value : undefined;
}

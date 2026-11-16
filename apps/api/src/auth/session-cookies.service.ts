import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { CookieOptions, Response } from "express";

import type { Env } from "../config/env.schema";
import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
  REFRESH_TTL_MS,
} from "./auth.constants";

/**
 * Sets and clears the two session cookies. Both are httpOnly (JavaScript cannot read them),
 * SameSite=Lax (not sent on cross-site requests other than plain navigation) and Secure whenever
 * COOKIE_SECURE is on (always in production, enforced by the environment check). No Domain
 * attribute, so they belong to the exact host that set them.
 *
 *   ls_at  access token  path /                 15 minutes  (also lets the web app's route protection
 *                                                             see that a session exists)
 *   ls_rt  refresh token path /api/v1/auth      30 days     (only ever sent to the auth endpoints)
 */
@Injectable()
export class SessionCookies {
  private readonly secure: boolean;

  constructor(config: ConfigService<Env, true>) {
    this.secure = config.get("COOKIE_SECURE", { infer: true });
  }

  private base(path: string): CookieOptions {
    return { httpOnly: true, secure: this.secure, sameSite: "lax", path };
  }

  set(res: Response, session: { accessToken: string; refreshToken: string }): void {
    res.cookie(ACCESS_COOKIE, session.accessToken, {
      ...this.base("/"),
      maxAge: ACCESS_TTL_SECONDS * 1000,
    });
    res.cookie(REFRESH_COOKIE, session.refreshToken, {
      ...this.base(REFRESH_COOKIE_PATH),
      maxAge: REFRESH_TTL_MS,
    });
  }

  /** Clears both cookies. The attributes must match the ones used to set them, or browsers keep them. */
  clear(res: Response): void {
    res.clearCookie(ACCESS_COOKIE, this.base("/"));
    res.clearCookie(REFRESH_COOKIE, this.base(REFRESH_COOKIE_PATH));
  }
}

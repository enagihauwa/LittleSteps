import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";

import { ACCESS_COOKIE } from "./auth.constants";
import type { RequestWithParent } from "./current-parent.decorator";
import { IS_PUBLIC_KEY } from "./public.decorator";
import { TokensService } from "./tokens.service";

/**
 * Global guard: every route needs a valid access-token cookie unless it is @Public().
 * It checks the token only (no database lookup), so a token stays valid until it expires, at
 * most 15 minutes after logout or account deletion; handlers that need the live parent record
 * look it up themselves (ADR-039).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokensService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<RequestWithParent>();
    const cookie: unknown = (request.cookies as Record<string, unknown> | undefined)?.[
      ACCESS_COOKIE
    ];
    const verified =
      typeof cookie === "string" ? await this.tokens.verifyAccessToken(cookie) : null;
    if (!verified) {
      throw new UnauthorizedException({ message: "Please log in", code: "UNAUTHENTICATED" });
    }
    request.parent = { id: verified.parentId, sessionId: verified.sessionId };
    return true;
  }
}

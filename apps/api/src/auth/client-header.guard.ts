import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { Request } from "express";

import { CLIENT_HEADER, CLIENT_HEADER_VALUE } from "./auth.constants";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Global guard: any request that changes something (POST, PATCH, PUT, DELETE) must send
 * `X-LS-Client: web`. Browsers will not add a custom header to a cross-site form or image
 * request, and a cross-site script call needs a CORS preflight that this API refuses, so with
 * SameSite=Lax cookies this closes the CSRF door (docs/ARCHITECTURE.md section 5). It applies
 * to public routes too (login, register) so every write goes through the same rule.
 */
@Injectable()
export class ClientHeaderGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method.toUpperCase())) return true;
    if (request.header(CLIENT_HEADER) !== CLIENT_HEADER_VALUE) {
      throw new ForbiddenException({
        message: "Missing or invalid client header",
        code: "FORBIDDEN",
      });
    }
    return true;
  }
}

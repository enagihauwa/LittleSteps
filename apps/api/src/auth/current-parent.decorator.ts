import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { Request } from "express";

/** Who is making the request. Set by JwtAuthGuard from the verified access token. */
export interface AuthenticatedParent {
  id: string;
}

export type RequestWithParent = Request & { parent?: AuthenticatedParent };

/** `handler(@CurrentParent() parent: AuthenticatedParent)`: only valid on non-public routes. */
export const CurrentParent = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedParent => {
    const parent = context.switchToHttp().getRequest<RequestWithParent>().parent;
    if (!parent) throw new Error("CurrentParent used on a route that is not authenticated");
    return parent;
  },
);

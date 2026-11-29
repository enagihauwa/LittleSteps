import { RequestMethod } from "@nestjs/common";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants";
import { ModulesContainer } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";

import { IS_PUBLIC_KEY } from "../../src/auth/public.decorator";

export interface RouteInfo {
  key: string;
  method: string;
  path: string;
  isPublic: boolean;
  hasThrottleOverride: boolean;
  skipsThrottle: boolean;
}

const METHOD_NAMES: Record<number, string> = {
  [RequestMethod.GET]: "GET",
  [RequestMethod.POST]: "POST",
  [RequestMethod.PUT]: "PUT",
  [RequestMethod.DELETE]: "DELETE",
  [RequestMethod.PATCH]: "PATCH",
  [RequestMethod.OPTIONS]: "OPTIONS",
  [RequestMethod.HEAD]: "HEAD",
  [RequestMethod.ALL]: "ALL",
};

/** Every route of every controller, with the decisions made about it. */
export function collectRoutes(app: NestExpressApplication): RouteInfo[] {
  const routes: RouteInfo[] = [];
  for (const module of app.get(ModulesContainer).values()) {
    for (const wrapper of module.controllers.values()) {
      const controller = wrapper.metatype as (new () => object) | null;
      if (!controller) continue;
      const base = String(Reflect.getMetadata(PATH_METADATA, controller) ?? "");
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler = (controller.prototype as Record<string, unknown>)[name];
        if (typeof handler !== "function") continue;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as number | undefined;
        if (method === undefined) continue;
        const sub = String(Reflect.getMetadata(PATH_METADATA, handler) ?? "");
        const path = `/api/v1/${[base, sub].filter((p) => p && p !== "/").join("/")}`.replace(
          /\/+$/,
          "",
        );
        const meta = (key: string) =>
          Reflect.getMetadata(key, handler) ?? Reflect.getMetadata(key, controller);
        const methodName = METHOD_NAMES[method] ?? String(method);
        routes.push({
          key: `${methodName} ${path}`,
          method: methodName,
          path,
          isPublic: meta(IS_PUBLIC_KEY) === true,
          hasThrottleOverride: meta("THROTTLER:LIMITdefault") !== undefined,
          skipsThrottle: meta("THROTTLER:SKIPdefault") === true,
        });
      }
    }
  }
  return routes.sort((a, b) => a.key.localeCompare(b.key));
}

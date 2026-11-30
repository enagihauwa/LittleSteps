import { ConfigService } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { Logger } from "nestjs-pino";

import type { Env } from "./config/env.schema";
import { setupOpenApi } from "./openapi/openapi";

export const API_PREFIX = "api/v1";
export const MAX_BODY_SIZE = "100kb";

/**
 * HTTP-level settings shared by the real server (main.ts) and integration tests, so tests
 * exercise the same configuration. Error filter, validation pipe and rate limiting are
 * registered as providers in AppModule/CommonModule.
 */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const webOrigin = new URL(config.get("WEB_BASE_URL", { infer: true })).origin;

  app.useLogger(app.get(Logger));

  // The API only returns JSON: nothing may be loaded or framed from a response.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      crossOriginResourcePolicy: { policy: "same-site" },
      referrerPolicy: { policy: "no-referrer" },
    }),
  );
  // Answers carry family data, so nothing may keep them. Routes whose content is the same for
  // everyone say otherwise with their own header.
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(cookieParser());
  app.useBodyParser("json", { limit: MAX_BODY_SIZE });

  // Only the web app's origin may call the API from a browser (cookies included).
  app.enableCors({
    origin: [webOrigin], // allow-list: other origins get no CORS headers at all
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "X-LS-Client", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id", "Retry-After"],
    maxAge: 600,
  });

  // Behind a reverse proxy the connection address is the proxy's; with TRUST_PROXY=n Express reads
  // the client's address from X-Forwarded-For, trusting exactly n proxies (so it cannot be faked).
  const trustProxy = config.get("TRUST_PROXY", { infer: true });
  if (trustProxy > 0) app.set("trust proxy", trustProxy);

  app.setGlobalPrefix(API_PREFIX);
  setupOpenApi(app, config.get("NODE_ENV", { infer: true }));
  app.enableShutdownHooks();
}

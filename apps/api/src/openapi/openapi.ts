import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";

import { ACCESS_COOKIE } from "../auth/auth.constants";

export const DOCS_PATH = "api/docs";

/** Cookie names are the contract with the web app (docs/ARCHITECTURE.md section 5). */
export { ACCESS_COOKIE };

/**
 * One tag per API module, used with `@ApiTags(API_TAGS.X)` on controllers.
 * Tags only appear in the document once a controller uses them.
 */
export const API_TAGS = {
  HEALTH: "Health",
  AUTH: "Auth",
  PARENT: "Parent profile",
  CHILDREN: "Children",
  CONTENT: "Content",
  PROGRESS: "Progress",
  REWARDS: "Rewards",
  DASHBOARD: "Parent dashboard",
  PRIVACY: "Privacy",
} as const;

const DESCRIPTION = [
  "REST API for LittleSteps, a toddler learning app managed by parents.",
  "",
  "**Authentication:** parents sign in with email and password; the API sets httpOnly cookies (`ls_at` access, `ls_rt` refresh). Children have no accounts.",
  "",
  "**Required header:** every state-changing request (POST, PATCH, DELETE) must send `X-LS-Client: web`.",
  "",
  "**Errors:** all errors share one body: `{ statusCode, error, message, requestId, code?, details? }`.",
].join("\n");

export function buildOpenApiDocument(app: NestExpressApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle("LittleSteps API")
    .setDescription(DESCRIPTION)
    .setVersion("0.0.0")
    .addCookieAuth(ACCESS_COOKIE, { type: "apiKey", in: "cookie", name: ACCESS_COOKIE })
    .build();
  return SwaggerModule.createDocument(app, config);
}

/**
 * Serves Swagger UI and the raw spec (`/api/docs`, `/api/docs-json`) outside production only.
 * In production the interactive docs are not exposed at all; use the exported openapi.json
 * (`pnpm --filter @littlesteps/api openapi:export`). Decision recorded as ADR-022.
 */
export function setupOpenApi(app: NestExpressApplication, nodeEnv: string): void {
  if (nodeEnv === "production") return;

  // The rest of the API sends `default-src 'none'`; Swagger UI needs its own scripts and
  // styles from the same origin. Scoped to the docs path so no other route is relaxed.
  app.use(
    `/${DOCS_PATH}`,
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: { upgradeInsecureRequests: null, frameAncestors: ["'none'"] },
      },
      crossOriginResourcePolicy: { policy: "same-origin" },
    }),
  );

  SwaggerModule.setup(DOCS_PATH, app, () => buildOpenApiDocument(app), {
    jsonDocumentUrl: `${DOCS_PATH}-json`,
    yamlDocumentUrl: `${DOCS_PATH}-yaml`,
    customSiteTitle: "LittleSteps API",
  });
}

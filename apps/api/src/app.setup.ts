import type { INestApplication } from "@nestjs/common";

export const API_PREFIX = "api/v1";

/**
 * Settings shared by the real server (main.ts) and integration tests, so tests
 * exercise the same configuration. Cross-cutting infrastructure (validation,
 * error filter, logging, security headers) is added in TKT-008.
 */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  app.enableShutdownHooks();
}

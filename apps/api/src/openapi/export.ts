import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";

import { AppModule } from "../app.module";
import { configureApp } from "../app.setup";
import { buildOpenApiDocument } from "./openapi";

/**
 * Writes the OpenAPI document to a file without starting a server or touching the database.
 * Uses fixed dummy configuration (NODE_ENV=test) so the output is deterministic and no real
 * secrets or .env file are involved.
 *
 * Usage: pnpm --filter @littlesteps/api openapi:export [output-path]   (default: openapi.json)
 */
const DUMMY_ENV: Record<string, string> = {
  NODE_ENV: "test",
  LOG_LEVEL: "silent",
  WEB_BASE_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://export:export@localhost:5432/export",
  JWT_ACCESS_SECRET: "openapi-export-only-secret-not-used-anywhere-1234",
  MAIL_HOST: "localhost",
  MAIL_PORT: "1025",
  MAIL_FROM: "export <export@littlesteps.local>",
};

async function main(): Promise<void> {
  Object.assign(process.env, DUMMY_ENV);

  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(), {
    logger: false,
  });
  configureApp(app);

  const document = buildOpenApiDocument(app);
  const outPath = resolve(process.argv[2] ?? "openapi.json");
  writeFileSync(outPath, JSON.stringify(document, null, 2) + "\n");
  await app.close();

  console.warn(`OpenAPI document written to ${outPath}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

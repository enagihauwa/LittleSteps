import { defineConfig } from "prisma/config";

/**
 * Prisma CLI configuration (Prisma 7). Run all `prisma ...` commands from the repo root
 * (see the db:* scripts in package.json).
 *
 * DATABASE_URL comes from the environment; for local development it is read from
 * apps/api/.env when present. Prisma does not load .env files itself.
 */
try {
  process.loadEnvFile("apps/api/.env");
} catch {
  // No local .env (CI, production, or not created yet): rely on the real environment.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});

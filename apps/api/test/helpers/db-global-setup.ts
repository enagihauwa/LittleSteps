import { execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { Client } from "pg";

import { assertIsTestDatabase, baseTestDatabaseUrl, dropWorkerDatabases } from "./test-database";

/**
 * Runs once before the "integration" Jest project: applies all migrations to the template test
 * database (`prisma migrate deploy`, the same command used in production) and removes stale
 * per-worker clones so every run starts from the current schema.
 */
export default async function globalSetup(): Promise<void> {
  const url = baseTestDatabaseUrl();
  assertIsTestDatabase(url);

  const repoRoot = resolve(__dirname, "../../../..");
  const prismaCli = resolve(dirname(require.resolve("prisma/package.json")), "build/index.js");

  try {
    if (await templateIsUpToDate(url, join(repoRoot, "prisma/migrations"))) {
      await dropWorkerDatabases();
      return;
    }
    execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
      cwd: repoRoot,
      env: { ...process.env, DATABASE_URL: url },
      stdio: "pipe",
    });
    await dropWorkerDatabases();
  } catch (error) {
    const output = String((error as { stderr?: Buffer; stdout?: Buffer }).stderr ?? error);
    throw new Error(
      "Could not prepare the test database. Is it running? Start it with `pnpm infra:up`.\n" +
        output,
      { cause: error },
    );
  }
}

/**
 * Starting the Prisma CLI takes several seconds, so skip it when every migration in the
 * repository is already applied to the template database. (Migrations are immutable once
 * merged, so name matching is sufficient; CI always starts from an empty database.)
 */
async function templateIsUpToDate(url: string, migrationsDir: string): Promise<boolean> {
  const expected = readdirSync(migrationsDir).filter((name) =>
    statSync(join(migrationsDir, name)).isDirectory(),
  );
  const client = new Client({ connectionString: url });
  try {
    await client.connect();
    const { rows } = await client.query<{ migration_name: string }>(
      "SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL",
    );
    const applied = new Set(rows.map((r) => r.migration_name));
    return expected.length > 0 && expected.every((name) => applied.has(name));
  } catch {
    return false; // no migrations table yet (or database unreachable): let migrate deploy decide
  } finally {
    await client.end().catch(() => undefined);
  }
}

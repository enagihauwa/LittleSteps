import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";

import { assertIsTestDatabase, testDatabaseUrl } from "./test-database";

/**
 * Runs once before the "db" Jest project: applies all migrations to the test database
 * (`prisma migrate deploy`, the same command used in production).
 */
export default async function globalSetup(): Promise<void> {
  const url = testDatabaseUrl();
  assertIsTestDatabase(url);

  const repoRoot = resolve(__dirname, "../../../..");
  const prismaCli = resolve(dirname(require.resolve("prisma/package.json")), "build/index.js");

  try {
    execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
      cwd: repoRoot,
      env: { ...process.env, DATABASE_URL: url },
      stdio: "pipe",
    });
  } catch (error) {
    const output = String((error as { stderr?: Buffer; stdout?: Buffer }).stderr ?? error);
    throw new Error(
      "Could not apply migrations to the test database. Is it running? Start it with " +
        "`pnpm infra:up`.\n" +
        output,
      { cause: error },
    );
  }
}

import { PrismaPg } from "@prisma/adapter-pg";
import { Client } from "pg";

import { PrismaClient } from "../../src/generated/prisma/client";

/**
 * Test database strategy (docs: README "Testing"):
 *
 *  - `littlesteps_test` is the migrated TEMPLATE. The Jest global setup applies migrations to it.
 *  - Every Jest worker lazily gets its OWN database, `littlesteps_test_w<N>`, cloned from the
 *    template. Tests in one worker run one at a time and truncate their database between
 *    tests, so parallel workers can never see or wipe each other's data.
 *  - Every helper refuses to touch a database whose name does not look like a test database.
 */

/** Default for local development: the docker-compose database (see README). CI overrides it. */
const DEFAULT_TEST_DATABASE_URL =
  "postgresql://littlesteps:littlesteps_dev_only@127.0.0.1:5442/littlesteps_test";

const SAFE_IDENTIFIER = /^[A-Za-z0-9_]+$/;
/** Names tests are allowed to modify: the template, its per-worker clones, and the e2e DB. */
const TEST_DATABASE_NAME = /_test$|_test_w\d+$|_e2e$/;

/** Advisory-lock key serialising worker database creation (cloning needs an idle template). */
const CLONE_LOCK_KEY = 727_001;

/** How long to wait for that lock before failing with a clear message (never hang silently). */
function cloneLockTimeoutMs(): number {
  return Number(process.env["TEST_DB_CLONE_LOCK_TIMEOUT_MS"] ?? 60_000);
}

export function baseTestDatabaseUrl(): string {
  return process.env["TEST_DATABASE_URL"] ?? DEFAULT_TEST_DATABASE_URL;
}

function databaseName(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
}

/**
 * Safety guard: automated tests run migrations, truncate and write data, so they must never
 * point at the development or production database.
 */
export function assertTestDatabaseName(name: string): void {
  if (!SAFE_IDENTIFIER.test(name) || !TEST_DATABASE_NAME.test(name)) {
    throw new Error(
      `Refusing to run database tests against "${name}": the database name must end in "_test" ` +
        `(or be a "_test_w<N>" worker clone).`,
    );
  }
}

export function assertIsTestDatabase(url: string): void {
  assertTestDatabaseName(databaseName(url));
}

export function workerId(): string {
  return process.env["JEST_WORKER_ID"] ?? "1";
}

export function workerDatabaseName(id: string = workerId()): string {
  const base = databaseName(baseTestDatabaseUrl());
  assertTestDatabaseName(base);
  return `${base}_w${id}`;
}

export function workerDatabaseUrl(id: string = workerId()): string {
  const url = new URL(baseTestDatabaseUrl());
  url.pathname = `/${workerDatabaseName(id)}`;
  return url.toString();
}

/** Runs `fn` on a short-lived connection to the server's maintenance database. */
export async function withAdminClient<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const url = new URL(baseTestDatabaseUrl());
  url.pathname = "/postgres";
  const client = new Client({
    connectionString: url.toString(),
    connectionTimeoutMillis: 10_000,
    statement_timeout: 60_000,
  });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/** Drops every per-worker clone (used by the global setup and teardown). */
export async function dropWorkerDatabases(): Promise<void> {
  const base = databaseName(baseTestDatabaseUrl());
  assertTestDatabaseName(base);
  await withAdminClient(async (client) => {
    const { rows } = await client.query<{ datname: string }>(
      "SELECT datname FROM pg_database WHERE datname ~ $1",
      [`^${base}_w[0-9]+$`],
    );
    for (const { datname } of rows) {
      assertTestDatabaseName(datname);
      await client.query(`DROP DATABASE IF EXISTS "${datname}" WITH (FORCE)`);
    }
  });
}

/** Polls for the clone lock instead of blocking forever if another test run is stuck. */
export async function acquireCloneLock(client: Client): Promise<void> {
  const deadline = Date.now() + cloneLockTimeoutMs();
  for (;;) {
    const { rows } = await client.query<{ locked: boolean }>(
      "SELECT pg_try_advisory_lock($1) AS locked",
      [CLONE_LOCK_KEY],
    );
    if (rows[0]?.locked) return;
    if (Date.now() > deadline) {
      throw new Error(
        "Timed out waiting to clone the test database: another test run may still be active " +
          "or stuck. Stop other Jest runs (do not run two integration runs at once) and retry.",
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

let ensured: Promise<void> | undefined;

/** Creates this worker's database from the migrated template, once per worker. */
export function ensureWorkerDatabase(): Promise<void> {
  ensured ??= createWorkerDatabase();
  return ensured;
}

async function createWorkerDatabase(): Promise<void> {
  const base = databaseName(baseTestDatabaseUrl());
  const name = workerDatabaseName();
  assertTestDatabaseName(name);

  await withAdminClient(async (client) => {
    // Cloning requires that nobody else is connected to the template, so clones are serialised.
    await acquireCloneLock(client);
    try {
      const exists = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
      if (exists.rowCount === 0) {
        await client.query(`CREATE DATABASE "${name}" TEMPLATE "${base}"`);
      }
    } finally {
      await client.query("SELECT pg_advisory_unlock($1)", [CLONE_LOCK_KEY]);
    }
  });
}

/** Prisma client for this worker's database (call `ensureWorkerDatabase()` first). */
export function createTestPrisma(url: string = workerDatabaseUrl()): PrismaClient {
  assertIsTestDatabase(url);
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

/**
 * Empties every table (except Prisma's migration bookkeeping) so each test starts from a
 * clean database. Verifies the connected database is a test database before truncating, and
 * only truncates tables that actually contain rows (TRUNCATE is comparatively slow).
 */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  const nameRows = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  assertTestDatabaseName(String(nameRows[0]?.name));

  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;

  // Table names come from the catalogue and are quoted; no user input reaches this SQL.
  const probe = tables
    .map((t) => `SELECT '${t.tablename}' AS name WHERE EXISTS (SELECT 1 FROM "${t.tablename}")`)
    .join(" UNION ALL ");
  const dirty = await prisma.$queryRawUnsafe<{ name: string }[]>(probe);
  if (dirty.length === 0) return;

  const list = dirty.map((t) => `"${t.name}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

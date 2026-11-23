/**
 * Everything the end-to-end tests need to agree on, in one place.
 *
 * The tests run against their **own** API, web server and database, started and stopped by
 * `global-setup.ts`, so they never touch the servers or the data a developer has open:
 *
 * - API on 4810 and web on 4910 (the development servers use 4800 and 4900);
 * - the database `littlesteps_e2e`, created fresh on every run on the same PostgreSQL server as
 *   development (it is distinct from the development and integration-test databases);
 * - the development Mailpit, where each test finds its own emails by recipient address.
 *
 * Every value can be overridden by an environment variable (the CI job does this).
 */
const env = process.env;

export const E2E = {
  apiPort: Number(env["E2E_API_PORT"] ?? 4810),
  webPort: Number(env["E2E_WEB_PORT"] ?? 4910),
  /** A server connection that may create and drop databases (local development defaults). */
  adminDatabaseUrl:
    env["E2E_ADMIN_DATABASE_URL"] ??
    "postgresql://littlesteps:littlesteps_dev_only@localhost:5442/postgres",
  databaseName: env["E2E_DATABASE_NAME"] ?? "littlesteps_e2e",
  mailSmtpPort: Number(env["E2E_MAIL_SMTP_PORT"] ?? 1125),
  mailpitUrl: env["E2E_MAILPIT_URL"] ?? "http://localhost:8125",
  /** Fake, only for this throwaway database; never reuse anywhere real. */
  jwtSecret: "e2e-only-secret-not-for-real-use-1234567890abcdef",
} as const;

export const WEB_URL = `http://localhost:${E2E.webPort}`;
export const API_URL = `http://localhost:${E2E.apiPort}`;

/** The e2e database's connection string, derived from the admin one. */
export function e2eDatabaseUrl(): string {
  const url = new URL(E2E.adminDatabaseUrl);
  url.pathname = `/${E2E.databaseName}`;
  return url.toString();
}

/**
 * A guard against ever pointing the tests at a database that matters: the name must end in
 * `_e2e`, and the server must be this machine or an explicitly allowed CI host.
 */
export function assertSafeE2eDatabase(): void {
  if (!/_e2e$/.test(E2E.databaseName)) {
    throw new Error(`Refusing to use database "${E2E.databaseName}": the name must end in _e2e`);
  }
  const host = new URL(E2E.adminDatabaseUrl).hostname;
  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host);
  if (!local && env["CI"] !== "true") {
    throw new Error(`Refusing to reset a database on "${host}" outside CI`);
  }
}

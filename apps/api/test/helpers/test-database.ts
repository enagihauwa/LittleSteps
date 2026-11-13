import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../../src/generated/prisma/client";

/**
 * Connection string for the isolated test database. Defaults to the docker-compose
 * development database for tests (docs: README "Local infrastructure"); CI overrides it.
 */
const DEFAULT_TEST_DATABASE_URL =
  "postgresql://littlesteps:littlesteps_dev_only@127.0.0.1:5442/littlesteps_test";

export function testDatabaseUrl(): string {
  return process.env["TEST_DATABASE_URL"] ?? DEFAULT_TEST_DATABASE_URL;
}

/**
 * Safety guard: automated tests run migrations and write data, so they must never point at
 * the development or production database. The database name must contain "_test".
 */
export function assertIsTestDatabase(url: string): void {
  const name = new URL(url).pathname.replace(/^\//, "");
  if (!/_test$|_test_|_e2e$/.test(name)) {
    throw new Error(
      `Refusing to run database tests against "${name}": the database name must end in "_test".`,
    );
  }
}

export function createTestPrisma(): PrismaClient {
  const url = testDatabaseUrl();
  assertIsTestDatabase(url);
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

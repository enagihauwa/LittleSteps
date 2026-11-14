import type { PrismaClient } from "../../src/generated/prisma/client";
import { createFactories, type Factories } from "../factories";
import {
  createTestPrisma,
  ensureWorkerDatabase,
  resetDatabase,
  workerDatabaseUrl,
} from "./test-database";

export interface TestDatabase {
  /** This worker's Prisma client (available inside tests and hooks). */
  readonly prisma: PrismaClient;
  /** Data factories bound to `prisma`. */
  readonly make: Factories;
  readonly url: string;
}

/**
 * Call once at the top of a `describe` (or file) that needs the database. It creates this
 * worker's database from the migrated template, then empties every table before each test, so
 * tests are independent and can be written without cleanup code.
 *
 *   const db = useTestDatabase();
 *   it("...", async () => { const parent = await db.make.parent(); ... db.prisma ... });
 */
export function useTestDatabase(): TestDatabase {
  let prisma: PrismaClient | undefined;
  let make: Factories | undefined;

  beforeAll(async () => {
    await ensureWorkerDatabase();
    prisma = createTestPrisma();
    make = createFactories(prisma);
  });

  beforeEach(async () => {
    await resetDatabase(requirePrisma());
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    prisma = undefined;
    make = undefined;
  });

  function requirePrisma(): PrismaClient {
    if (!prisma) throw new Error("useTestDatabase(): the database is only available inside tests.");
    return prisma;
  }

  return {
    get prisma() {
      return requirePrisma();
    },
    get make() {
      if (!make) throw new Error("useTestDatabase(): factories are only available inside tests.");
      return make;
    },
    url: workerDatabaseUrl(),
  };
}

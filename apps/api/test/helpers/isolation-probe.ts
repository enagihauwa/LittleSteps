import type { TestDatabase } from "./use-test-database";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Hammers the worker database with inserts, random pauses and exact-count assertions.
 * Two spec files run this at the same time; if workers ever shared a database (or one file's
 * reset could reach another's data), the counts would collide and a test would fail.
 */
export async function runIsolationProbe(db: TestDatabase, rounds = 12): Promise<void> {
  for (let round = 0; round < rounds; round++) {
    await db.make.parent();
    await sleep(Math.random() * 25);
    await db.make.parent();
    await db.make.child();
    await sleep(Math.random() * 25);

    // Each round adds 3 parents (2 direct + 1 from the child) and 1 child. Rows accumulate
    // within a test (the reset happens between tests), so the exact expected totals are known;
    // any row written by another worker would make these counts wrong.
    expect(await db.prisma.parent.count()).toBe(3 * (round + 1));
    expect(await db.prisma.child.count()).toBe(round + 1);
  }
}

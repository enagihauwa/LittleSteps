import { PrismaPg } from "@prisma/adapter-pg";

import { SEED_CONTENT } from "../../../prisma/seed-data";
import { SEED_REWARDS } from "../../../prisma/seed-data/rewards";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedContent } from "../src/seed/seed-content";
import { seedRewards } from "../src/seed/seed-rewards";

/** `pnpm db:seed`: puts the learning content into the database named by DATABASE_URL. */
async function main(): Promise<void> {
  // The same settings file the API and the other database commands read. A value already in the
  // environment (CI, production, the browser tests) wins over the file.
  try {
    process.loadEnvFile(".env");
  } catch {
    // No apps/api/.env: rely on the real environment.
  }
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not set");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    const summary = await seedContent(prisma, SEED_CONTENT);
    const rewards = await seedRewards(
      prisma,
      SEED_REWARDS,
      SEED_CONTENT.categories.map((c) => c.slug),
    );
    process.stdout.write(`Seeded: ${JSON.stringify({ ...summary, ...rewards })}
`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaPg } from "@prisma/adapter-pg";

import type { Env } from "../config/env.schema";
import { PrismaClient } from "../generated/prisma/client";
import { ReadinessService } from "../health/readiness.service";

/**
 * The single database client. Prisma connects lazily (on the first query), so the API still
 * starts when the database is briefly unavailable; `/health/ready` then reports it as down.
 * Only services use this class; controllers never touch the database.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService<Env, true>, readiness: ReadinessService) {
    super({
      adapter: new PrismaPg({
        connectionString: config.get("DATABASE_URL", { infer: true }),
        connectionTimeoutMillis: 5000,
      }),
    });
    readiness.register("database", async () => {
      await this.$queryRaw`SELECT 1`;
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}

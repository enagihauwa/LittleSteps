import { type DynamicModule, Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { LoggerModule } from "nestjs-pino";

import { AuthModule } from "./auth/auth.module";
import { CommonModule } from "./common/common.module";
import { buildPinoHttpOptions } from "./common/logging/logger.config";
import type { Env } from "./config/env.schema";
import { parseEnv } from "./config/env.schema";
import { HealthModule } from "./health/health.module";
import { PrismaModule } from "./prisma/prisma.module";
import { UsersModule } from "./users/users.module";

/**
 * Root module. Built through `register()` so the environment is validated when the app is
 * created (not as a side effect of importing this file), which keeps tests hermetic.
 */
@Module({})
export class AppModule {
  static register(): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          cache: true,
          // Tests supply their own environment; never let a developer's local .env leak in.
          ignoreEnvFile: process.env.NODE_ENV === "test",
          validate: parseEnv,
        }),
        LoggerModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (config: ConfigService<Env, true>) => ({
            pinoHttp: buildPinoHttpOptions({
              level: config.get("LOG_LEVEL", { infer: true }),
              pretty: config.get("NODE_ENV", { infer: true }) === "development",
            }),
          }),
        }),
        // Default limit for every route; sensitive routes get stricter limits (TKT-024).
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
        CommonModule,
        HealthModule,
        PrismaModule,
        UsersModule,
        AuthModule,
      ],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    };
  }
}

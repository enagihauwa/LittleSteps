import { type DynamicModule, Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { LoggerModule } from "nestjs-pino";

import { ActivitiesModule } from "./activities/activities.module";
import { AuthModule } from "./auth/auth.module";
import { ClientHeaderGuard } from "./auth/client-header.guard";
import { JwtAuthGuard } from "./auth/jwt-auth.guard";
import { ContentModule } from "./categories/categories.module";
import { ChildrenModule } from "./children/children.module";
import { CommonModule } from "./common/common.module";
import { buildPinoHttpOptions } from "./common/logging/logger.config";
import { MINUTE_MS, scaledLimit } from "./common/rate-limit";
import type { Env } from "./config/env.schema";
import { parseEnv } from "./config/env.schema";
import { ConsentModule } from "./consent/consent.module";
import { DashboardModule } from "./dashboard/dashboard.module";
import { HealthModule } from "./health/health.module";
import { MailModule } from "./mail/mail.module";
import { PrismaModule } from "./prisma/prisma.module";
import { PrivacyModule } from "./privacy/privacy.module";
import { ProgressModule } from "./progress/progress.module";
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
          ignoreEnvFile:
            process.env.NODE_ENV === "test" || process.env.JEST_WORKER_ID !== undefined,
          envFilePath: [".env", "apps/api/.env"],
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
        // Default limit for every route; the auth routes have stricter ones (AuthThrottle).
        ThrottlerModule.forRoot([{ ttl: MINUTE_MS, limit: scaledLimit(120) }]),
        CommonModule,
        HealthModule,
        PrismaModule,
        UsersModule,
        AuthModule,
        ChildrenModule,
        ContentModule,
        ActivitiesModule,
        ProgressModule,
        DashboardModule,
        PrivacyModule,
        ConsentModule,
        MailModule,
      ],
      // Guards run in this order: rate limit, then the client header (CSRF), then login.
      providers: [
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_GUARD, useClass: ClientHeaderGuard },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
      ],
    };
  }
}

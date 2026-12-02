import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Logger } from "nestjs-pino";

import { AppModule } from "./app.module";
import { API_PREFIX, configureApp } from "./app.setup";
import type { Env } from "./config/env.schema";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(), {
    bufferLogs: true,
  });
  configureApp(app);

  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const port = config.get("PORT", { infer: true });
  // Other computers on the same network must not reach a development server. A host needs the
  // API reachable from outside its own machine, so production listens on every address.
  const host = config.get("NODE_ENV", { infer: true }) === "production" ? "0.0.0.0" : "127.0.0.1";
  await app.listen(port, host);

  app.get(Logger).log(`API listening on port ${port} (prefix /${API_PREFIX})`);
}

bootstrap().catch((error: unknown) => {
  // Config errors are readable multi-line messages; print them without a stack trace.
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

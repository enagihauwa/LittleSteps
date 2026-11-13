import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import { parseEnv } from "./config/env.schema";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // Tests supply their own environment; never let a developer's local .env leak in.
      ignoreEnvFile: process.env.NODE_ENV === "test",
      validate: parseEnv,
    }),
  ],
})
export class AppModule {}

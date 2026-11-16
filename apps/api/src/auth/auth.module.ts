import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";

import type { Env } from "../config/env.schema";
import { UsersModule } from "../users/users.module";
import { AccountService } from "./account.service";
import { ACCESS_TTL_SECONDS, JWT_AUDIENCE, JWT_ISSUER } from "./auth.constants";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { ClientHeaderGuard } from "./client-header.guard";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { LoginBackoff } from "./login-backoff.service";
import { MeController } from "./me.controller";
import { PasswordHasher } from "./password-hasher.service";
import { PasswordResetService } from "./password-reset.service";
import { SessionCleanup } from "./session-cleanup.service";
import { SessionCookies } from "./session-cookies.service";
import { SessionsService } from "./sessions.service";
import { TokensService } from "./tokens.service";

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get("JWT_ACCESS_SECRET", { infer: true }),
        signOptions: {
          algorithm: "HS256",
          expiresIn: ACCESS_TTL_SECONDS,
          issuer: JWT_ISSUER,
          audience: JWT_AUDIENCE,
        },
      }),
    }),
  ],
  controllers: [AuthController, MeController],
  providers: [
    AuthService,
    AccountService,
    PasswordResetService,
    PasswordHasher,
    TokensService,
    SessionsService,
    LoginBackoff,
    SessionCookies,
    SessionCleanup,
    JwtAuthGuard,
    ClientHeaderGuard,
  ],
  // The guards are registered globally in AppModule; they are exported so it can build them.
  exports: [
    AccountService,
    PasswordHasher,
    TokensService,
    SessionsService,
    JwtAuthGuard,
    ClientHeaderGuard,
  ],
})
export class AuthModule {}

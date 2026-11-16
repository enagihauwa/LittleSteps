import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import type { Env } from "../config/env.schema";
import { PasswordResetService } from "./password-reset.service";
import { SessionsService } from "./sessions.service";

export const CLEANUP_FIRST_RUN_MS = 60_000;
export const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Removes expired refresh sessions once an hour (the first run is a minute after start). A plain
 * timer, not a scheduling library (ADR-039): this is the only scheduled job. The timers do not
 * keep the process alive, a failed run is logged and retried next hour, and nothing runs in
 * tests (they call `SessionsService.deleteExpired()` directly).
 */
@Injectable()
export class SessionCleanup implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SessionCleanup.name);
  private first: NodeJS.Timeout | undefined;
  private repeat: NodeJS.Timeout | undefined;

  constructor(
    private readonly sessions: SessionsService,
    private readonly resets: PasswordResetService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onModuleInit(): void {
    if (this.config.get("NODE_ENV", { infer: true }) === "test") return;
    this.first = setTimeout(() => {
      void this.run();
      this.repeat = setInterval(() => void this.run(), CLEANUP_INTERVAL_MS);
      this.repeat.unref();
    }, CLEANUP_FIRST_RUN_MS);
    this.first.unref();
  }

  onModuleDestroy(): void {
    clearTimeout(this.first);
    clearInterval(this.repeat);
  }

  async run(): Promise<void> {
    try {
      const removed = await this.sessions.deleteExpired();
      const links = await this.resets.deleteExpired();
      if (removed + links > 0) {
        this.logger.log(`Removed ${removed} expired sessions and ${links} expired reset links`);
      }
    } catch (error) {
      this.logger.warn(
        `Session cleanup failed: ${error instanceof Error ? error.message : "unknown"}`,
      );
    }
  }
}

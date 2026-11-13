import { Controller, Get, Res } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { Response } from "express";

import { type ReadinessResult, ReadinessService } from "./readiness.service";

/**
 * Liveness and readiness probes for uptime monitors and the hosting platform.
 * They must stay unauthenticated; the auth guard (TKT-024) marks them @Public().
 */
@SkipThrottle()
@Controller("health")
export class HealthController {
  constructor(private readonly readiness: ReadinessService) {}

  /** Process is up. Never touches dependencies. */
  @Get()
  live(): { status: "ok" } {
    return { status: "ok" };
  }

  /** Process can serve traffic: all registered dependency checks pass. */
  @Get("ready")
  async ready(
    @Res({ passthrough: true }) res: Response,
  ): Promise<ReadinessResult & { status: string }> {
    const result = await this.readiness.run();
    res.status(result.ok ? 200 : 503);
    return { status: result.ok ? "ok" : "unavailable", ...result };
  }
}

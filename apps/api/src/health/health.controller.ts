import { Controller, Get, Res } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import type { Response } from "express";

import { Public } from "../auth/public.decorator";
import { API_TAGS } from "../openapi/openapi";
import { LivenessDto, ReadinessDto } from "./health.dto";
import { ReadinessService } from "./readiness.service";

/**
 * Liveness and readiness probes for uptime monitors and the hosting platform.
 * They must stay unauthenticated; the auth guard (TKT-024) marks them @Public().
 */
@Public()
@ApiTags(API_TAGS.HEALTH)
@SkipThrottle()
@Controller("health")
export class HealthController {
  constructor(private readonly readiness: ReadinessService) {}

  /** Process is up. Never touches dependencies. */
  @Get()
  @ApiOperation({
    summary: "Liveness probe",
    description: "Returns 200 while the process is running.",
  })
  @ApiOkResponse({ type: LivenessDto })
  live(): LivenessDto {
    return { status: "ok" };
  }

  /** Process can serve traffic: all registered dependency checks pass. */
  @Get("ready")
  @ApiOperation({
    summary: "Readiness probe",
    description: "Returns 200 when all dependency checks pass, otherwise 503 (same body shape).",
  })
  @ApiOkResponse({ type: ReadinessDto })
  @ApiResponse({ status: 503, description: "A dependency is down.", type: ReadinessDto })
  async ready(@Res({ passthrough: true }) res: Response): Promise<ReadinessDto> {
    const result = await this.readiness.run();
    res.status(result.ok ? 200 : 503);
    return { status: result.ok ? "ok" : "unavailable", ...result };
  }
}

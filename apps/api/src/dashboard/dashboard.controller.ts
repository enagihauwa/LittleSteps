import { Controller, Get, Header, Param } from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

import { ACCESS_COOKIE } from "../auth/auth.constants";
import { type AuthenticatedParent, CurrentParent } from "../auth/current-parent.decorator";
import { API_TAGS } from "../openapi/openapi";
import { DashboardSummaryDto } from "./dashboard.dto";
import { DashboardService } from "./dashboard.service";

@ApiTags(API_TAGS.DASHBOARD)
@ApiCookieAuth(ACCESS_COOKIE)
@ApiUnauthorizedResponse({ description: "Not logged in (code UNAUTHENTICATED)." })
@Controller("children/:childId/dashboard")
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get("summary")
  // It is this child's own data: only this browser may keep it, and it must be rechecked.
  @Header("Cache-Control", "private, no-cache")
  @ApiOperation({
    summary: "One child's progress at a glance",
    description:
      "Total stars, lessons completed of the total, every category with its completion and whether it has been explored, badges earned, when the child last played and the list of completed lessons. A child who has not played gets zeros and an empty list, never an error.",
  })
  @ApiOkResponse({ type: DashboardSummaryDto })
  @ApiNotFoundResponse({ description: "No such child, or it belongs to another parent." })
  summary(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
  ): Promise<DashboardSummaryDto> {
    return this.dashboard.summary(parent.id, childId);
  }
}

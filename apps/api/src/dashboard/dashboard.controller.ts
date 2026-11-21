import { Controller, Get, Header, Param, Query } from "@nestjs/common";
import {
  ApiBadRequestResponse,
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
import { DashboardSummaryDto, HistoryPageDto, HistoryQueryDto, PracticeDto } from "./dashboard.dto";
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

  @Get("history")
  @Header("Cache-Control", "private, no-cache")
  @ApiOperation({
    summary: "The activities a child has finished, newest first",
    description:
      "Paginated with `?page=1&pageSize=20` (up to 100): `{ items, page, pageSize, total }`. Each item has the date, stars, the activity, its lesson and category. Only finished activities are listed. A page past the end is an empty list.",
  })
  @ApiOkResponse({ type: HistoryPageDto })
  @ApiBadRequestResponse({ description: "page or pageSize is not a whole number in range." })
  @ApiNotFoundResponse({ description: "No such child, or it belongs to another parent." })
  history(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
    @Query() query: HistoryQueryDto,
  ): Promise<HistoryPageDto> {
    return this.dashboard.history(parent.id, childId, query.page, query.pageSize);
  }

  @Get("practice")
  @Header("Cache-Control", "private, no-cache")
  @ApiOperation({
    summary: "Gentle ideas for what to play together",
    description:
      "Rule-based and transparent: each idea has a plain `reason` and the counts it is `basedOn`. Empty until the child has finished at least 3 activities. Always carries a fixed disclaimer: these ideas are not an assessment and say nothing about development.",
  })
  @ApiOkResponse({ type: PracticeDto })
  @ApiNotFoundResponse({ description: "No such child, or it belongs to another parent." })
  practice(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
  ): Promise<PracticeDto> {
    return this.dashboard.practice(parent.id, childId);
  }
}

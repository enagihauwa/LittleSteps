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
import { ShelfRewardDto } from "./rewards.dto";
import { RewardsService } from "./rewards.service";

@ApiTags(API_TAGS.REWARDS)
@ApiCookieAuth(ACCESS_COOKIE)
@ApiUnauthorizedResponse({ description: "Not logged in (code UNAUTHENTICATED)." })
@Controller("children/:childId/rewards")
export class RewardsController {
  constructor(private readonly rewards: RewardsService) {}

  @Get()
  // It is this child's own data: only this browser may keep it, and it must be rechecked.
  @Header("Cache-Control", "private, no-cache")
  @ApiOperation({
    summary: "The child's reward shelf",
    description:
      "Every active reward in order, each with `earnedAt` (the time this child earned it, or null while it is still to be found). Rewards the child earned stay on the shelf even if switched off later.",
  })
  @ApiOkResponse({ type: [ShelfRewardDto] })
  @ApiNotFoundResponse({ description: "No such child, or it belongs to another parent." })
  shelf(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
  ): Promise<ShelfRewardDto[]> {
    return this.rewards.shelf(parent.id, childId);
  }
}

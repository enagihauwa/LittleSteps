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
import { ProgressCategoryDto } from "./progress.dto";
import { ProgressService } from "./progress.service";

@ApiTags(API_TAGS.PROGRESS)
@ApiCookieAuth(ACCESS_COOKIE)
@ApiUnauthorizedResponse({ description: "Not logged in (code UNAUTHENTICATED)." })
@Controller("children/:childId/progress")
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get()
  // It is this child's own data: only this browser may keep it, and it must be rechecked.
  @Header("Cache-Control", "private, no-cache")
  @ApiOperation({
    summary: "Progress per category and lesson",
    description:
      "Every published category in order, with the lessons suited to the child's age group, each with its status, best stars and times.",
  })
  @ApiOkResponse({ type: [ProgressCategoryDto] })
  @ApiNotFoundResponse({ description: "No such child, or it belongs to another parent." })
  read(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
  ): Promise<ProgressCategoryDto[]> {
    return this.progress.read(parent.id, childId);
  }
}

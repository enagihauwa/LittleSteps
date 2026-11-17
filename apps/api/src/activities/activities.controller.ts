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
import { API_TAGS } from "../openapi/openapi";
import { ActivityDto } from "./activities.dto";
import { ActivitiesService } from "./activities.service";

@ApiTags(API_TAGS.CONTENT)
@ApiCookieAuth(ACCESS_COOKIE)
@ApiUnauthorizedResponse({ description: "Not logged in (code UNAUTHENTICATED)." })
@Controller("activities")
export class ActivitiesController {
  constructor(private readonly activities: ActivitiesService) {}

  @Get(":activityId")
  // Content is the same for everyone, so the browser may keep it for a few minutes.
  @Header("Cache-Control", "private, max-age=300")
  @ApiOperation({
    summary: "A published activity with its questions and options, in order",
    description:
      "Includes which options are correct so games can give instant feedback (ADR-007). Toddler content is not secret; scoring is still checked by the server.",
  })
  @ApiOkResponse({ type: ActivityDto })
  @ApiNotFoundResponse({ description: "No such activity, or it is not published." })
  get(@Param("activityId") activityId: string): Promise<ActivityDto> {
    return this.activities.get(activityId);
  }
}

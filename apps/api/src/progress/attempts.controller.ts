import { Body, Controller, HttpCode, HttpStatus, Param, Post } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

import { ACCESS_COOKIE } from "../auth/auth.constants";
import { type AuthenticatedParent, CurrentParent } from "../auth/current-parent.decorator";
import { API_TAGS } from "../openapi/openapi";
import {
  AttemptResultDto,
  AttemptStartedDto,
  CompleteAttemptDto,
  StartAttemptDto,
} from "./attempts.dto";
import { AttemptsService } from "./attempts.service";

@ApiTags(API_TAGS.PROGRESS)
@ApiCookieAuth(ACCESS_COOKIE)
@ApiUnauthorizedResponse({ description: "Not logged in (code UNAUTHENTICATED)." })
@Controller("children/:childId/attempts")
export class AttemptsController {
  constructor(private readonly attempts: AttemptsService) {}

  @Post()
  @ApiOperation({
    summary: "Start an attempt at an activity",
    description:
      "The activity must be published and suited to the child's age group. Earlier unfinished attempts at it are abandoned.",
  })
  @ApiCreatedResponse({ type: AttemptStartedDto })
  @ApiNotFoundResponse({
    description: "No such child, or the activity is missing, unpublished or too advanced.",
  })
  start(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
    @Body() body: StartAttemptDto,
  ): Promise<AttemptStartedDto> {
    return this.attempts.start(parent.id, childId, body);
  }

  @Post(":attemptId/complete")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Finish an attempt and get its stars",
    description:
      "Send the hints and wrong tries; the server checks them against the stored activity and works out the stars (1 to 3). Stars in the request are refused. Sending it again returns the same result.",
  })
  @ApiOkResponse({ type: AttemptResultDto })
  @ApiBadRequestResponse({
    description: "Unknown or repeated questions, wrong tries that do not add up, or extra fields.",
  })
  @ApiNotFoundResponse({
    description: "No such child or attempt, or the attempt belongs to another child.",
  })
  @ApiConflictResponse({ description: "The attempt expired or was abandoned (code CONFLICT)." })
  complete(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
    @Param("attemptId") attemptId: string,
    @Body() body: CompleteAttemptDto,
  ): Promise<AttemptResultDto> {
    return this.attempts.complete(parent.id, childId, attemptId, body);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Res,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import type { Response } from "express";

import { AuthThrottle } from "../common/rate-limit";
import { API_TAGS } from "../openapi/openapi";
import { ParentDto } from "../users/parent.dto";
import { AccountService } from "./account.service";
import { ACCESS_COOKIE } from "./auth.constants";
import { type AuthenticatedParent, CurrentParent } from "./current-parent.decorator";
import { ChangePasswordDto, DeleteAccountDto, UpdateProfileDto } from "./dto/account.dto";
import { SessionCookies } from "./session-cookies.service";

const NEEDS_LOGIN = "Not logged in (code UNAUTHENTICATED).";
const WRONG_PASSWORD =
  "Incorrect password (code INVALID_CREDENTIALS). Shares the login attempt limit.";

@ApiTags(API_TAGS.PARENT)
@ApiCookieAuth(ACCESS_COOKIE)
@Controller("me")
export class MeController {
  constructor(
    private readonly account: AccountService,
    private readonly cookies: SessionCookies,
  ) {}

  @Get()
  @ApiOperation({ summary: "The signed-in parent" })
  @ApiOkResponse({ type: ParentDto })
  @ApiUnauthorizedResponse({ description: NEEDS_LOGIN })
  get(@CurrentParent() parent: AuthenticatedParent): Promise<ParentDto> {
    return this.account.get(parent.id);
  }

  @Patch()
  @ApiOperation({
    summary: "Update the display name and/or break reminder",
    description:
      "Send only what changes. `breakReminderMinutes` is 5 to 120, or null to turn it off.",
  })
  @ApiOkResponse({ type: ParentDto })
  @ApiUnauthorizedResponse({ description: NEEDS_LOGIN })
  update(
    @CurrentParent() parent: AuthenticatedParent,
    @Body() body: UpdateProfileDto,
  ): Promise<ParentDto> {
    return this.account.update(parent.id, body);
  }

  @Post("change-password")
  @AuthThrottle("sensitive")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Change the password",
    description:
      "Needs the current password. Ends every other session of this parent; the current one stays signed in.",
  })
  @ApiNoContentResponse({ description: "Password changed." })
  @ApiUnauthorizedResponse({ description: NEEDS_LOGIN })
  @ApiForbiddenResponse({ description: WRONG_PASSWORD })
  async changePassword(
    @CurrentParent() parent: AuthenticatedParent,
    @Body() body: ChangePasswordDto,
  ): Promise<void> {
    await this.account.changePassword(parent.id, body, parent.sessionId);
  }

  @Delete()
  @AuthThrottle("sensitive")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Delete the account and all its data",
    description:
      "Needs the password. Erases the parent, every child profile and all progress, rewards, sessions and consents, and clears the cookies. Cannot be undone.",
  })
  @ApiNoContentResponse({ description: "Account deleted; cookies cleared." })
  @ApiUnauthorizedResponse({ description: NEEDS_LOGIN })
  @ApiForbiddenResponse({ description: WRONG_PASSWORD })
  async remove(
    @CurrentParent() parent: AuthenticatedParent,
    @Body() body: DeleteAccountDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.account.deleteAccount(parent.id, body.password);
    this.cookies.clear(res);
  }
}

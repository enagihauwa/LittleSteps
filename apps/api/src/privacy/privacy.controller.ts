import { Body, Controller, Header, HttpCode, HttpStatus, Param, Post } from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

import { AccountService } from "../auth/account.service";
import { ACCESS_COOKIE } from "../auth/auth.constants";
import { type AuthenticatedParent, CurrentParent } from "../auth/current-parent.decorator";
import { DeleteAccountDto } from "../auth/dto/account.dto";
import { ChildrenService } from "../children/children.service";
import { AuthThrottle } from "../common/rate-limit";
import { API_TAGS } from "../openapi/openapi";
import { ExportService } from "./export.service";

const WRONG_PASSWORD = "Incorrect password (code INVALID_CREDENTIALS).";
const NOT_YOURS = "No such child, or it belongs to another parent (404, the same for both).";
const DOWNLOAD = 'attachment; filename="littlesteps-data.json"';

/**
 * Data export (TKT-070). These are POST requests although they only read: the password is sent
 * in the body, never in an address (which ends up in logs, history and referrers), and the answer
 * must never be cached.
 */
@ApiTags(API_TAGS.PRIVACY)
@ApiCookieAuth(ACCESS_COOKIE)
@ApiUnauthorizedResponse({ description: "Not logged in (code UNAUTHENTICATED)." })
@Controller()
export class PrivacyController {
  constructor(
    private readonly exports: ExportService,
    private readonly account: AccountService,
    private readonly children: ChildrenService,
  ) {}

  @Post("me/export")
  @HttpCode(HttpStatus.OK)
  @AuthThrottle("sensitive")
  @Header("Cache-Control", "no-store")
  @Header("Content-Disposition", DOWNLOAD)
  @ApiOperation({
    summary: "Download all your data",
    description:
      "Needs your password. Returns a JSON file with your profile, your consent records and, for every child, their profile, lesson progress, finished and started activities and badges. It never contains password hashes, login tokens or anyone else's data.",
  })
  @ApiOkResponse({ description: "The export (format `littlesteps-export-v1`)." })
  @ApiForbiddenResponse({ description: WRONG_PASSWORD })
  async exportMine(@CurrentParent() parent: AuthenticatedParent, @Body() body: DeleteAccountDto) {
    await this.account.confirmPassword(parent.id, body.password);
    return this.exports.forParent(parent.id);
  }

  @Post("children/:childId/export")
  @HttpCode(HttpStatus.OK)
  @AuthThrottle("sensitive")
  @Header("Cache-Control", "no-store")
  @Header("Content-Disposition", DOWNLOAD)
  @ApiOperation({
    summary: "Download one child's data",
    description: "Needs your password. The same detail as the full export, for one child.",
  })
  @ApiOkResponse({ description: "The export (format `littlesteps-export-v1`)." })
  @ApiNotFoundResponse({ description: NOT_YOURS })
  @ApiForbiddenResponse({ description: WRONG_PASSWORD })
  async exportChild(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
    @Body() body: DeleteAccountDto,
  ) {
    // Ownership first, so a child that is not yours is a 404 whatever password was sent.
    await this.children.findOwned(parent.id, childId);
    await this.account.confirmPassword(parent.id, body.password);
    return this.exports.forChild(parent.id, childId);
  }
}

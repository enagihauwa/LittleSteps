import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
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
import { AuthThrottle } from "../common/rate-limit";
import { API_TAGS } from "../openapi/openapi";
import { ChildrenService } from "./children.service";
import { ChildDto, CreateChildDto, UpdateChildDto } from "./dto/child.dto";

const NEEDS_LOGIN = "Not logged in (code UNAUTHENTICATED).";
const NOT_YOURS = "No such child, or it belongs to another parent (404, the same for both).";

@ApiTags(API_TAGS.CHILDREN)
@ApiCookieAuth(ACCESS_COOKIE)
@ApiUnauthorizedResponse({ description: NEEDS_LOGIN })
@Controller("children")
export class ChildrenController {
  constructor(
    private readonly children: ChildrenService,
    private readonly account: AccountService,
  ) {}

  @Get()
  @ApiOperation({ summary: "Your children, oldest first" })
  @ApiOkResponse({ type: [ChildDto] })
  list(@CurrentParent() parent: AuthenticatedParent): Promise<ChildDto[]> {
    return this.children.list(parent.id);
  }

  @Post()
  @ApiOperation({
    summary: "Add a child",
    description: "Up to 6 per parent. The nickname must be unique among your children.",
  })
  @ApiCreatedResponse({ type: ChildDto })
  @ApiConflictResponse({ description: "Nickname already used, or 6 children already (CONFLICT)." })
  create(
    @CurrentParent() parent: AuthenticatedParent,
    @Body() body: CreateChildDto,
  ): Promise<ChildDto> {
    return this.children.create(parent.id, body);
  }

  @Get(":childId")
  @ApiOperation({ summary: "One of your children" })
  @ApiOkResponse({ type: ChildDto })
  @ApiNotFoundResponse({ description: NOT_YOURS })
  get(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
  ): Promise<ChildDto> {
    return this.children.findOwned(parent.id, childId);
  }

  @Patch(":childId")
  @ApiOperation({
    summary: "Change nickname, age group or avatar",
    description: "Send only what changes.",
  })
  @ApiOkResponse({ type: ChildDto })
  @ApiNotFoundResponse({ description: NOT_YOURS })
  @ApiConflictResponse({ description: "Nickname already used (CONFLICT)." })
  update(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
    @Body() body: UpdateChildDto,
  ): Promise<ChildDto> {
    return this.children.update(parent.id, childId, body);
  }

  @Delete(":childId")
  @AuthThrottle("sensitive")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Delete a child and all their progress",
    description: "Needs your password. Cannot be undone.",
  })
  @ApiNoContentResponse({ description: "Deleted." })
  @ApiNotFoundResponse({ description: NOT_YOURS })
  @ApiForbiddenResponse({ description: "Incorrect password (code INVALID_CREDENTIALS)." })
  async remove(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
    @Body() body: DeleteAccountDto,
  ): Promise<void> {
    // Ownership first, so a child that is not yours is a 404 whatever password was sent.
    await this.children.findOwned(parent.id, childId);
    await this.account.confirmPassword(parent.id, body.password);
    await this.children.delete(parent.id, childId);
  }
}

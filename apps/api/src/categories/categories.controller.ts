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
import { CategoriesService } from "./categories.service";
import { CategoryDto, LessonSummaryDto } from "./dto/content.dto";

// Contains the child's progress, so it may be kept only by this browser and must be rechecked.
const PRIVATE_FRESH = "private, no-cache";

@ApiTags(API_TAGS.CONTENT)
@ApiCookieAuth(ACCESS_COOKIE)
@ApiUnauthorizedResponse({ description: "Not logged in (code UNAUTHENTICATED)." })
@Controller("children/:childId/categories")
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @Header("Cache-Control", PRIVATE_FRESH)
  @ApiOperation({
    summary: "Published categories for this child, with how many lessons they have completed",
    description: "Only lessons suited to the child's age group are counted.",
  })
  @ApiOkResponse({ type: [CategoryDto] })
  @ApiNotFoundResponse({ description: "No such child, or it belongs to another parent." })
  list(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
  ): Promise<CategoryDto[]> {
    return this.categories.listCategories(parent.id, childId);
  }

  @Get(":slug/lessons")
  @Header("Cache-Control", PRIVATE_FRESH)
  @ApiOperation({
    summary: "Lessons of a category suited to this child, in order, with status and best stars",
  })
  @ApiOkResponse({ type: [LessonSummaryDto] })
  @ApiNotFoundResponse({ description: "No such child or category (or an unpublished category)." })
  lessons(
    @CurrentParent() parent: AuthenticatedParent,
    @Param("childId") childId: string,
    @Param("slug") slug: string,
  ): Promise<LessonSummaryDto[]> {
    return this.categories.listLessons(parent.id, childId, slug);
  }
}

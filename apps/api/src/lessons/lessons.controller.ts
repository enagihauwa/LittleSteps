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
import { LessonDto } from "../categories/dto/content.dto";
import { API_TAGS } from "../openapi/openapi";
import { LessonsService } from "./lessons.service";

@ApiTags(API_TAGS.CONTENT)
@ApiCookieAuth(ACCESS_COOKIE)
@ApiUnauthorizedResponse({ description: "Not logged in (code UNAUTHENTICATED)." })
@Controller("lessons")
export class LessonsController {
  constructor(private readonly lessons: LessonsService) {}

  @Get(":lessonId")
  // Lesson content is the same for everyone, so the browser may keep it for a few minutes.
  @Header("Cache-Control", "private, max-age=300")
  @ApiOperation({ summary: "A published lesson with its activities (titles and types) in order" })
  @ApiOkResponse({ type: LessonDto })
  @ApiNotFoundResponse({ description: "No such lesson, or it is not published." })
  get(@Param("lessonId") lessonId: string): Promise<LessonDto> {
    return this.lessons.get(lessonId);
  }
}

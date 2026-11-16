import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from "@nestjs/swagger";

import { API_TAGS } from "../openapi/openapi";
import { ParentDto } from "../users/parent.dto";
import { AuthService } from "./auth.service";
import { RegisterDto } from "./dto/register.dto";

@ApiTags(API_TAGS.AUTH)
@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Register a parent account",
    description:
      "Creates a parent. The email is trimmed and lower-cased; the password is stored only as an Argon2id hash and is never returned. The response does not sign the parent in (see POST /auth/login).",
  })
  @ApiCreatedResponse({ type: ParentDto, description: "The new parent (no password, no hash)." })
  @ApiBadRequestResponse({
    description:
      "Validation failed (code VALIDATION_FAILED). `details` lists each field and a plain-language message. Unknown properties are rejected.",
  })
  @ApiConflictResponse({
    description:
      "An account already exists for that email (code CONFLICT). The message is deliberately generic.",
  })
  @ApiTooManyRequestsResponse({ description: "Too many requests (code RATE_LIMITED)." })
  register(@Body() body: RegisterDto): Promise<ParentDto> {
    return this.auth.register(body);
  }
}

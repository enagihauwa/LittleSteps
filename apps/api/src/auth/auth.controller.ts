import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import type { Request, Response } from "express";

import { AuthThrottle } from "../common/rate-limit";
import { API_TAGS } from "../openapi/openapi";
import { ParentDto } from "../users/parent.dto";
import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";
import { ConfirmPasswordResetDto, RequestPasswordResetDto } from "./dto/password-reset.dto";
import { RegisterDto } from "./dto/register.dto";
import { PasswordResetService } from "./password-reset.service";
import { Public } from "./public.decorator";
import { refreshCookieOf } from "./request-cookies";
import { SessionCookies } from "./session-cookies.service";

const CLIENT_HEADER_NOTE =
  "Requires the header `X-LS-Client: web` (403 FORBIDDEN without it). Sets the `ls_at` and `ls_rt` httpOnly cookies; no token is ever in the response body.";

@ApiTags(API_TAGS.AUTH)
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: SessionCookies,
    private readonly passwordReset: PasswordResetService,
  ) {}

  @Public()
  @AuthThrottle("register")
  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Register a parent account and sign in",
    description: `Creates a parent. The email is trimmed and lower-cased; the password is stored only as an Argon2id hash and is never returned. The parent is signed in straight away. ${CLIENT_HEADER_NOTE}`,
  })
  @ApiCreatedResponse({ type: ParentDto, description: "The new parent (no password, no hash)." })
  @ApiBadRequestResponse({
    description:
      "Validation failed (code VALIDATION_FAILED). `details` lists each field and a plain-language message. Unknown properties are rejected.",
  })
  @ApiForbiddenResponse({ description: "Missing `X-LS-Client` header (code FORBIDDEN)." })
  @ApiConflictResponse({
    description:
      "An account already exists for that email (code CONFLICT). The message is deliberately generic.",
  })
  @ApiTooManyRequestsResponse({ description: "Too many requests (code RATE_LIMITED)." })
  async register(
    @Body() body: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ParentDto> {
    const { parent, session } = await this.auth.register(body);
    this.cookies.set(res, session);
    return parent;
  }

  @Public()
  @AuthThrottle("login")
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Log in",
    description: `Checks the email and password. ${CLIENT_HEADER_NOTE}`,
  })
  @ApiOkResponse({ type: ParentDto })
  @ApiBadRequestResponse({ description: "Validation failed (code VALIDATION_FAILED)." })
  @ApiUnauthorizedResponse({
    description:
      "Incorrect email or password (code INVALID_CREDENTIALS). The same answer, and about the same time, for an unknown email and a wrong password.",
  })
  @ApiForbiddenResponse({ description: "Missing `X-LS-Client` header (code FORBIDDEN)." })
  @ApiTooManyRequestsResponse({ description: "Too many requests (code RATE_LIMITED)." })
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ParentDto> {
    const { parent, session } = await this.auth.login(body);
    this.cookies.set(res, session);
    return parent;
  }

  @Public()
  @AuthThrottle("refresh")
  @Post("refresh")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Renew the session",
    description:
      "Uses the `ls_rt` cookie (sent only to /api/v1/auth). Retires that token and sets a new `ls_at` and `ls_rt`. A token that was already used is treated as stolen: the whole session family is revoked and the parent must log in again. Public because the access token has usually expired by now.",
  })
  @ApiNoContentResponse({ description: "Session renewed; new cookies set." })
  @ApiUnauthorizedResponse({
    description:
      "No, unknown, expired or already-used refresh token (code UNAUTHENTICATED). Cookies are cleared.",
  })
  @ApiForbiddenResponse({ description: "Missing `X-LS-Client` header (code FORBIDDEN)." })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    try {
      this.cookies.set(res, await this.auth.refresh(refreshCookieOf(req)));
    } catch (error) {
      if (error instanceof UnauthorizedException) this.cookies.clear(res);
      throw error;
    }
  }

  @Public()
  @AuthThrottle("logout")
  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Log out",
    description:
      "Ends this session and clears both cookies. Always succeeds, even without a session or with an expired access token (so a parent can always log out).",
  })
  @ApiNoContentResponse({ description: "Logged out; cookies cleared." })
  @ApiForbiddenResponse({ description: "Missing `X-LS-Client` header (code FORBIDDEN)." })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(refreshCookieOf(req));
    this.cookies.clear(res);
  }

  @Public()
  @AuthThrottle("resetRequest")
  @Post("password-reset/request")
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: "Ask for a password reset email",
    description:
      "Always answers 202 with no body, whether or not the address has an account, so it cannot be used to find accounts. If it does, an email with a single-use link (valid 30 minutes) is sent; asking again within a minute sends nothing new, and only the newest link works.",
  })
  @ApiAcceptedResponse({ description: "Accepted. Nothing is revealed about the address." })
  @ApiBadRequestResponse({ description: "The email is not a valid address (VALIDATION_FAILED)." })
  @ApiForbiddenResponse({ description: "Missing `X-LS-Client` header (code FORBIDDEN)." })
  @ApiTooManyRequestsResponse({ description: "Too many requests (code RATE_LIMITED)." })
  async requestPasswordReset(@Body() body: RequestPasswordResetDto): Promise<void> {
    await this.passwordReset.request(body.email);
  }

  @Public()
  @AuthThrottle("resetConfirm")
  @Post("password-reset/confirm")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Set a new password from a reset link",
    description:
      "Uses the token from the emailed link, once. Ends every session of the parent. Does not sign in. A wrong, used or expired link is always the same 400 on `token`; a weak new password is a 400 on `newPassword` and does not use up the link.",
  })
  @ApiNoContentResponse({ description: "Password changed; log in with the new one." })
  @ApiBadRequestResponse({
    description: "Invalid or expired link, or an unacceptable new password.",
  })
  @ApiForbiddenResponse({ description: "Missing `X-LS-Client` header (code FORBIDDEN)." })
  @ApiTooManyRequestsResponse({ description: "Too many requests (code RATE_LIMITED)." })
  async confirmPasswordReset(@Body() body: ConfirmPasswordResetDto): Promise<void> {
    await this.passwordReset.confirm(body.token, body.newPassword);
  }
}

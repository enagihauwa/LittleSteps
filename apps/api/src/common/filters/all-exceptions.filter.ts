import type { ApiErrorBody, ApiFieldError, ErrorCode } from "@littlesteps/shared";
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import type { Request, Response } from "express";

import { REQUEST_ID_HEADER } from "../request-id";

/** Thrown by the validation pipe so field-level details reach the client. */
export class ValidationFailedException extends HttpException {
  constructor(public readonly details: ApiFieldError[]) {
    super({ message: "Validation failed", details }, HttpStatus.BAD_REQUEST);
  }
}

/** A 429 raised by our own code (not the throttler); the filter adds the Retry-After header. */
export class RateLimitedException extends HttpException {
  constructor(
    public readonly retryAfterSeconds: number,
    message: string,
  ) {
    super({ message, code: "RATE_LIMITED" }, HttpStatus.TOO_MANY_REQUESTS);
  }
}

/** Nest's built-in message for unmatched routes, e.g. "Cannot GET /api/v1/x?y=z". */
const ROUTE_NOT_FOUND = /^Cannot (GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD) /;

const STATUS_TO_CODE: Partial<Record<number, ErrorCode>> = {
  400: "VALIDATION_FAILED",
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  429: "RATE_LIMITED",
};

const STATUS_PHRASES: Partial<Record<number, string>> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  409: "Conflict",
  413: "Payload Too Large",
  415: "Unsupported Media Type",
  422: "Unprocessable Entity",
  429: "Too Many Requests",
  500: "Internal Server Error",
  503: "Service Unavailable",
};

/**
 * Turns every thrown error into the uniform error body documented in
 * docs/API_DOCUMENTATION.md. Unknown errors become a generic 500: no message,
 * stack or internals ever leave the server (they are logged with the request ID instead).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request & { id?: string }>();
    const res = ctx.getResponse<Response>();

    const requestId = String(req.id ?? res.getHeader("X-Request-Id") ?? "unknown");
    const body = this.toBody(exception, requestId);

    if (body.statusCode >= 500) {
      // The kind of error and where it happened, not its message: a database error's message can
      // quote the values being saved (names, emails).
      this.logger.error({ requestId, ...describeFailure(exception) }, "Unhandled exception");
    }

    if (res.headersSent) return;
    res.setHeader(REQUEST_ID_HEADER, requestId);
    if (exception instanceof RateLimitedException) {
      res.setHeader("Retry-After", String(Math.max(1, exception.retryAfterSeconds)));
    }
    res.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown, requestId: string): ApiErrorBody {
    if (!(exception instanceof HttpException)) {
      return {
        statusCode: 500,
        error: STATUS_PHRASES[500] ?? "Internal Server Error",
        message: "Something went wrong",
        requestId,
        code: "INTERNAL_ERROR",
      };
    }

    const statusCode = exception.getStatus();
    const response = exception.getResponse();
    const payload = typeof response === "object" && response !== null ? response : {};
    const record = payload as Record<string, unknown>;

    // A 400 that none of our code raised comes from the body parser, whose message can quote what
    // the sender wrote ("Unexpected token ..."): answer in our own words.
    const parserFault =
      statusCode === 400 && !(exception instanceof ValidationFailedException) && !record["code"];
    const message = ROUTE_NOT_FOUND.test(exception.message)
      ? "Resource not found" // Nest's default echoes the URL (and query string); don't
      : parserFault
        ? "The request could not be read"
        : pickMessage(record, exception.message);
    const body: ApiErrorBody = {
      statusCode,
      error: STATUS_PHRASES[statusCode] ?? "Error",
      // 5xx messages are not shown to clients, whatever the exception said.
      message: statusCode >= 500 ? "Something went wrong" : message,
      requestId,
    };

    const code = (record["code"] as ErrorCode | undefined) ?? STATUS_TO_CODE[statusCode];
    if (statusCode >= 500) body.code = "INTERNAL_ERROR";
    else if (code) body.code = code;

    if (exception instanceof ValidationFailedException) body.details = exception.details;
    return body;
  }
}

/** What is safe to log about an unexpected error: its kind, code and the places it came from. */
export function describeFailure(error: unknown): {
  type: string;
  code?: string;
  where: string[];
} {
  if (!(error instanceof Error)) return { type: typeof error, where: [] };
  const code = (error as { code?: unknown }).code;
  const where = (error.stack ?? "")
    .split("\n")
    .filter((line) => line.trimStart().startsWith("at "))
    .slice(0, 6)
    .map((line) => line.trim());
  return { type: error.name, ...(typeof code === "string" ? { code } : {}), where };
}

function pickMessage(record: Record<string, unknown>, fallback: string): string {
  const message = record["message"];
  if (typeof message === "string") return message;
  if (Array.isArray(message) && message.every((m) => typeof m === "string")) {
    return message.join("; ");
  }
  return fallback;
}

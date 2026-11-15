import { type ApiFieldError, ERROR_CODES, type ErrorCode } from "@littlesteps/shared";

/**
 * What went wrong, in a form the UI can act on:
 *  - "http": the server answered with an error status (it has a status, usually a code)
 *  - "network": the request never got an answer (offline, server down, blocked)
 *  - "timeout": no answer in time
 *  - "parse": the answer was not what we expected (not JSON, or not the expected shape)
 */
export type ApiErrorKind = "http" | "network" | "timeout" | "parse";

export interface ApiErrorInit {
  kind: ApiErrorKind;
  /** HTTP status, or 0 when there was no response. */
  status: number;
  message: string;
  code?: ErrorCode;
  requestId?: string;
  details?: ApiFieldError[];
}

/** Every failed API call becomes one of these (the API's uniform error body, docs/API_DOCUMENTATION.md). */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number;
  readonly code: ErrorCode | undefined;
  /** Quote this to support: it is the same id as in the server log. Contains no personal data. */
  readonly requestId: string | undefined;
  readonly details: ApiFieldError[];

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = "ApiError";
    this.kind = init.kind;
    this.status = init.status;
    this.code = init.code;
    this.requestId = init.requestId;
    this.details = init.details ?? [];
  }

  get isUnauthenticated(): boolean {
    return this.status === 401;
  }

  /** True for failures that are worth trying again automatically (and only for reads). */
  get isTransient(): boolean {
    return this.kind === "network" || this.kind === "timeout" || this.status >= 500;
  }

  /** First message per field, ready to show beside form fields. */
  fieldErrors(): Record<string, string> {
    const result: Record<string, string> = {};
    for (const detail of this.details) result[detail.field] ??= detail.message;
    return result;
  }

  /** Builds an ApiError from a non-2xx response body (which may not be JSON at all). */
  static fromResponse(status: number, body: unknown, headerRequestId?: string | null): ApiError {
    const record =
      typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
    const code = ERROR_CODES.find((candidate) => candidate === record["code"]);
    const details = Array.isArray(record["details"])
      ? record["details"].flatMap((item): ApiFieldError[] => {
          const entry = item as Record<string, unknown> | null;
          return typeof entry?.["field"] === "string" && typeof entry["message"] === "string"
            ? [{ field: entry["field"], message: entry["message"] }]
            : [];
        })
      : [];
    const requestId =
      typeof record["requestId"] === "string"
        ? record["requestId"]
        : (headerRequestId ?? undefined);
    return new ApiError({
      kind: "http",
      status,
      message:
        typeof record["message"] === "string" ? record["message"] : `Request failed (${status})`,
      ...(code ? { code } : {}),
      ...(requestId ? { requestId } : {}),
      details,
    });
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

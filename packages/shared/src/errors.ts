/** Stable machine-readable error codes returned in API error bodies. */
export const ERROR_CODES = [
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "INVALID_CREDENTIALS",
  "CHILD_LIMIT_REACHED",
  "CONSENT_REQUIRED",
  "INTERNAL_ERROR",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiFieldError {
  field: string;
  message: string;
}

/** Uniform error body (docs/API_DOCUMENTATION.md, Conventions). */
export interface ApiErrorBody {
  statusCode: number;
  error: string;
  message: string;
  requestId: string;
  code?: ErrorCode;
  details?: ApiFieldError[];
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

import { isApiError } from "@/services/api-error";

export interface ErrorDescription {
  title: string;
  /** Plain words for a parent; never a status code, stack trace or server text. */
  message: string;
  /** Whether "Try again" can help. */
  retryable: boolean;
}

/**
 * Turns any error into friendly words. The server's own message is never shown (it can be
 * technical); the stable `code` decides the wording.
 */
export function describeApiError(error: unknown): ErrorDescription {
  if (!isApiError(error)) {
    return {
      title: "Something went wrong",
      message: "That did not work, but it is not your fault. Please try again.",
      retryable: true,
    };
  }
  if (error.kind === "network") {
    return {
      title: "We could not reach LittleSteps",
      message: "Check your internet connection and try again.",
      retryable: true,
    };
  }
  if (error.kind === "timeout") {
    return {
      title: "That is taking too long",
      message: "The connection seems slow. Please try again.",
      retryable: true,
    };
  }
  if (error.kind === "parse") {
    return {
      title: "Something went wrong",
      message: "We got a reply we could not understand. Please try again in a moment.",
      retryable: true,
    };
  }
  switch (error.code) {
    case "UNAUTHENTICATED":
      return {
        title: "Please log in again",
        message: "Your session has ended, so we need you to log in again.",
        retryable: false,
      };
    case "FORBIDDEN":
      return {
        title: "You cannot do that",
        message: "This account does not have access to that.",
        retryable: false,
      };
    case "NOT_FOUND":
      return {
        title: "We could not find that",
        message: "It may have been removed, or the link is wrong.",
        retryable: false,
      };
    case "RATE_LIMITED":
      return {
        title: "Too many tries",
        message: "Please wait a minute and try again.",
        retryable: true,
      };
    case "VALIDATION_FAILED":
      return {
        title: "Please check what you entered",
        message: "Some details need changing before this can be saved.",
        retryable: false,
      };
    case "CONFLICT":
      return {
        title: "That clashes with something that already exists",
        message: "Please change it and try again.",
        retryable: false,
      };
    case "CHILD_LIMIT_REACHED":
      return {
        title: "Child limit reached",
        message: "An account can have up to six children.",
        retryable: false,
      };
    default:
      return error.status >= 500
        ? {
            title: "Something went wrong on our side",
            message: "It is not your fault. Please try again in a little while.",
            retryable: true,
          }
        : {
            title: "Something went wrong",
            message: "That did not work. Please try again.",
            retryable: true,
          };
  }
}

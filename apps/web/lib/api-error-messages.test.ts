import { ERROR_CODES } from "@littlesteps/shared";
import { describe, expect, it } from "vitest";

import { ApiError } from "@/services/api-error";

import { describeApiError } from "./api-error-messages";

const http = (status: number, code?: (typeof ERROR_CODES)[number]) =>
  new ApiError({
    kind: "http",
    status,
    message: "SERVER TEXT should never be shown",
    ...(code ? { code } : {}),
  });

describe("describeApiError", () => {
  it("never exposes the server's own message, status numbers or stack", () => {
    const samples: unknown[] = [
      ...ERROR_CODES.map((code) => http(400, code)),
      http(500),
      http(418),
      new ApiError({ kind: "network", status: 0, message: "TypeError: Failed to fetch" }),
      new ApiError({ kind: "timeout", status: 0, message: "SERVER TEXT" }),
      new ApiError({ kind: "parse", status: 200, message: "SERVER TEXT" }),
      new Error("secret internal detail"),
      "weird",
      undefined,
    ];
    for (const sample of samples) {
      const { title, message } = describeApiError(sample);
      expect(`${title} ${message}`).not.toMatch(
        /SERVER TEXT|secret|TypeError|\b[45]\d\d\b|undefined/,
      );
      expect(title.length).toBeGreaterThan(0);
      expect(message.length).toBeGreaterThan(0);
    }
  });

  it("has wording for every error code the API can send", () => {
    const titles = new Set(ERROR_CODES.map((code) => describeApiError(http(400, code)).title));
    expect(titles.size).toBeGreaterThanOrEqual(7);
  });

  it("says when there is no connection", () => {
    const d = describeApiError(new ApiError({ kind: "network", status: 0, message: "x" }));
    expect(d.message).toMatch(/internet connection/i);
    expect(d.retryable).toBe(true);
  });

  it("offers retry when it can help and not when it cannot", () => {
    expect(describeApiError(http(500)).retryable).toBe(true);
    expect(describeApiError(http(429, "RATE_LIMITED")).retryable).toBe(true);
    expect(describeApiError(http(404, "NOT_FOUND")).retryable).toBe(false);
    expect(describeApiError(http(403, "FORBIDDEN")).retryable).toBe(false);
    expect(describeApiError(http(400, "VALIDATION_FAILED")).retryable).toBe(false);
    expect(describeApiError(http(401, "UNAUTHENTICATED")).retryable).toBe(false);
  });

  it("is gentle about server faults (not the parent's fault)", () => {
    expect(describeApiError(http(500)).message).toMatch(/not your fault/i);
  });
});

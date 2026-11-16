import type { ArgumentsHost } from "@nestjs/common";

import { REQUEST_ID_HEADER } from "../request-id";
import { AllExceptionsFilter, RateLimitedException } from "./all-exceptions.filter";

function run(exception: unknown) {
  const headers: Record<string, string> = {};
  let status = 0;
  let body: Record<string, unknown> = {};
  const res = {
    headersSent: false,
    getHeader: () => undefined,
    setHeader: (name: string, value: string) => {
      headers[name] = value;
    },
    status: (code: number) => {
      status = code;
      return { json: (payload: Record<string, unknown>) => (body = payload) };
    },
  };
  const host = {
    switchToHttp: () => ({ getRequest: () => ({ id: "req-1" }), getResponse: () => res }),
  } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return { headers, status, body };
}

describe("RateLimitedException through the error filter", () => {
  it("answers 429 in the uniform format with the RATE_LIMITED code and a Retry-After header", () => {
    const { status, body, headers } = run(new RateLimitedException(42, "Please wait a little"));
    expect(status).toBe(429);
    expect(body).toMatchObject({
      statusCode: 429,
      error: "Too Many Requests",
      message: "Please wait a little",
      code: "RATE_LIMITED",
      requestId: "req-1",
    });
    expect(headers["Retry-After"]).toBe("42");
    expect(headers[REQUEST_ID_HEADER]).toBe("req-1");
  });

  it("never sends a Retry-After below 1 second", () => {
    expect(run(new RateLimitedException(0, "x")).headers["Retry-After"]).toBe("1");
  });

  it("other errors get no Retry-After header", () => {
    expect(run(new Error("boom")).headers["Retry-After"]).toBeUndefined();
  });
});

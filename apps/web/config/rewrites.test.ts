import { describe, expect, it } from "vitest";

import { buildApiRewrites, DEFAULT_API_PROXY_TARGET, normaliseApiTarget } from "./rewrites";

describe("API proxy rewrites", () => {
  it("forwards /api/* to the API on the default local address", () => {
    expect(buildApiRewrites(undefined)).toEqual([
      { source: "/api/:path*", destination: `${DEFAULT_API_PROXY_TARGET}/api/:path*` },
    ]);
  });

  it("uses the configured target and ignores a trailing slash", () => {
    expect(buildApiRewrites("https://api.internal.example/")).toEqual([
      { source: "/api/:path*", destination: "https://api.internal.example/api/:path*" },
    ]);
    expect(normaliseApiTarget("http://localhost:9999///")).toBe("http://localhost:9999");
  });

  it("only proxies the /api prefix", () => {
    const [rule] = buildApiRewrites(undefined);
    expect(rule?.source.startsWith("/api/")).toBe(true);
  });

  it.each(["not a url", "/relative/path", "ftp://example.org", "javascript:alert(1)"])(
    "rejects an invalid target: %s",
    (bad) => {
      expect(() => normaliseApiTarget(bad)).toThrow(/API_PROXY_TARGET/);
    },
  );
});

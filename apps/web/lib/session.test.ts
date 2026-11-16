import { describe, expect, it } from "vitest";

import { ROUTES } from "./routes";
import { isProtectedPath, loginUrl, PROTECTED_PREFIXES, safeReturnTo } from "./session";

describe("safeReturnTo", () => {
  it.each([
    "/dashboard",
    "/dashboard/",
    "/settings",
    "/children/abc-123",
    "/play/child-1",
    "/dashboard?tab=history",
    "/play/c1?x=1&y=2",
  ])("accepts the internal protected path %s", (value) => expect(safeReturnTo(value)).toBe(value));

  it.each([
    ["an absolute URL", "https://evil.example/dashboard"],
    ["a protocol-relative URL", "//evil.example/dashboard"],
    ["a backslash trick", "/\\evil.example"],
    ["javascript:", "javascript:alert(1)"],
    ["data:", "data:text/html,x"],
    ["an encoded slash trick", "/dashboard/%2F%2Fevil.example"],
    ["a double slash inside", "/dashboard//evil"],
    ["dot segments", "/dashboard/../login"],
    ["a path outside the protected areas", "/login"],
    ["the home page", "/"],
    ["a look-alike prefix", "/dashboardx"],
    ["a different prefix", "/api/v1/me"],
    ["no leading slash", "dashboard"],
    ["a fragment", "/dashboard#x"],
    ["spaces", "/dashboard /x"],
    ["a control character", "/dashboard\n/x"],
    ["a query with a URL", "/dashboard?next=https://evil.example"],
    ["a very long value", `/dashboard/${"a".repeat(400)}`],
    ["an empty string", ""],
  ])("rejects %s", (_name, value) => expect(safeReturnTo(value)).toBe(ROUTES.dashboard));

  it("rejects missing values and uses the fallback given", () => {
    expect(safeReturnTo(null)).toBe(ROUTES.dashboard);
    expect(safeReturnTo(undefined)).toBe(ROUTES.dashboard);
    expect(safeReturnTo("https://x.test", "/play")).toBe("/play");
  });
});

describe("isProtectedPath and loginUrl", () => {
  it("knows the protected areas and their sub-pages, and nothing else", () => {
    for (const prefix of PROTECTED_PREFIXES) {
      expect(isProtectedPath(prefix)).toBe(true);
      expect(isProtectedPath(`${prefix}/x`)).toBe(true);
    }
    for (const open of ["/", "/login", "/register", "/privacy", "/dev/gallery", "/dashboardx"]) {
      expect(isProtectedPath(open)).toBe(false);
    }
  });

  it("builds a login address that carries only a safe returnTo", () => {
    expect(loginUrl("/dashboard?tab=a")).toBe("/login?returnTo=%2Fdashboard%3Ftab%3Da");
    expect(loginUrl("https://evil.example")).toBe("/login");
    expect(loginUrl()).toBe("/login");
  });
});

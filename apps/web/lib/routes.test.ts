import { describe, expect, it } from "vitest";

import { childHome, PARENT_NAV, ROUTES } from "./routes";

describe("routes", () => {
  it("every route is an absolute in-app path", () => {
    for (const path of Object.values(ROUTES)) expect(path).toMatch(/^\/[a-z-]*$/);
  });

  it("childHome falls back to the picker and encodes the id", () => {
    expect(childHome(undefined)).toBe("/play");
    expect(childHome("abc")).toBe("/play/abc");
    expect(childHome("a/b c")).toBe("/play/a%2Fb%20c");
  });

  it("the parent navigation only points at declared routes", () => {
    const known = new Set<string>(Object.values(ROUTES));
    for (const item of PARENT_NAV) expect(known.has(item.href)).toBe(true);
  });
});

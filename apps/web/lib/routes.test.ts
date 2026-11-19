import { describe, expect, it } from "vitest";

import { categoryHref, childHome, lessonHref, PARENT_NAV, ROUTES } from "./routes";

describe("routes", () => {
  it("every route is an absolute in-app path", () => {
    for (const path of Object.values(ROUTES)) expect(path).toMatch(/^\/[a-z-]*$/);
  });

  it("childHome falls back to the picker and encodes the id", () => {
    expect(childHome(undefined)).toBe("/play");
    expect(childHome("abc")).toBe("/play/abc");
    expect(childHome("a/b c")).toBe("/play/a%2Fb%20c");
  });

  it("builds the child-mode category and lesson addresses, encoding each part", () => {
    expect(categoryHref("c1", "colours-shapes")).toBe("/play/c1/categories/colours-shapes");
    expect(categoryHref("c 1", "a/b")).toBe("/play/c%201/categories/a%2Fb");
    expect(lessonHref("c1", "l-9")).toBe("/play/c1/lessons/l-9");
  });

  it("the parent navigation only points at declared routes", () => {
    const known = new Set<string>(Object.values(ROUTES));
    for (const item of PARENT_NAV) expect(known.has(item.href)).toBe(true);
  });
});

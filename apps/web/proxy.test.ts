// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { PROTECTED_PREFIXES } from "@/lib/session";

import { config, proxy } from "./proxy";

const request = (path: string, cookie?: string) =>
  new NextRequest(`http://localhost:4900${path}`, cookie ? { headers: { cookie } } : {});

describe("proxy (route protection)", () => {
  it("lets a visitor with a session cookie through", () => {
    const res = proxy(request("/dashboard", "ls_at=abc"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it.each(["/dashboard", "/dashboard/x", "/children", "/settings", "/play", "/play/c1"])(
    "sends %s to login, remembering the way back",
    (path) => {
      const res = proxy(request(path));
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(
        `http://localhost:4900/login?returnTo=${encodeURIComponent(path)}`,
      );
    },
  );

  it("keeps a simple query string in the way back", () => {
    const res = proxy(request("/dashboard?tab=history"));
    expect(res.headers.get("location")).toBe(
      `http://localhost:4900/login?returnTo=${encodeURIComponent("/dashboard?tab=history")}`,
    );
  });

  it("ignores an unrelated cookie, and never builds an off-site address", () => {
    const res = proxy(request("/dashboard", "other=1"));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location") ?? "").origin).toBe("http://localhost:4900");
  });

  it("an odd path falls back to a plain login address", () => {
    const res = proxy(request("/dashboard/%2F%2Fevil"));
    expect(res.headers.get("location")).toBe("http://localhost:4900/login");
  });

  it("the matcher covers exactly the protected areas", () => {
    expect([...config.matcher].sort()).toEqual(PROTECTED_PREFIXES.map((p) => `${p}/:path*`).sort());
  });
});

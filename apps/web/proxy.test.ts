// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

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

  it("gives every page a policy with a fresh nonce, in the response and the request", () => {
    const first = proxy(request("/login"));
    const second = proxy(request("/login"));
    const policy = first.headers.get("content-security-policy") ?? "";
    expect(policy).toContain("default-src 'self'");
    const nonce = /'nonce-([^']+)'/.exec(policy)?.[1];
    expect(nonce).toBeTruthy();
    expect(second.headers.get("content-security-policy")).not.toContain(`'nonce-${nonce}'`);
    // Next.js reads the nonce from the request headers it is given.
    expect(first.headers.get("x-middleware-request-content-security-policy")).toBe(policy);
  });

  it("also protects pages that need a login: the policy is on the page when there is a cookie", () => {
    const res = proxy(request("/dashboard", "ls_at=abc"));
    expect(res.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });

  describe("matcher", () => {
    const [rule] = config.matcher as { source: string; missing: unknown[] }[];
    const matches = (path: string) => new RegExp(`^${rule!.source}$`).test(path);

    it.each(["/", "/login", "/privacy", "/dashboard", "/dashboard/abc/report", "/play/c1"])(
      "covers the page %s",
      (path) => expect(matches(path)).toBe(true),
    );

    it.each([
      "/api/v1/auth/login",
      "/_next/static/chunks/main.js",
      "/_next/image",
      "/audio/clip.mp3",
      "/icon.svg",
      "/favicon.ico",
    ])("skips %s", (path) => expect(matches(path)).toBe(false));

    it("skips link prefetches", () => {
      expect(rule!.missing).toContainEqual({ type: "header", key: "next-router-prefetch" });
    });
  });
});

import { describe, expect, it } from "vitest";

import { buildCsp, makeNonce } from "./csp";

const directive = (policy: string, name: string) =>
  policy
    .split("; ")
    .find((d) => d.startsWith(`${name} `))
    ?.split(" ")
    .slice(1) ?? [];

describe("buildCsp (production)", () => {
  const policy = buildCsp({ nonce: "abc", dev: false });

  it("allows only the site's own address by default", () => {
    expect(directive(policy, "default-src")).toEqual(["'self'"]);
    for (const name of ["font-src", "media-src", "manifest-src", "connect-src"]) {
      expect(directive(policy, name)).toEqual(["'self'"]);
    }
    expect(policy).not.toMatch(/https?:|\*/);
  });

  it("scripts need the nonce, and eval and inline scripts are not allowed", () => {
    const scripts = directive(policy, "script-src");
    expect(scripts).toEqual(["'self'", "'nonce-abc'", "'strict-dynamic'"]);
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).not.toContain("wasm-unsafe-eval");
    expect(directive(policy, "script-src")).not.toContain("'unsafe-inline'");
  });

  it("style tags need the nonce; only style attributes may be inline", () => {
    expect(directive(policy, "style-src")).toEqual(["'self'", "'nonce-abc'"]);
    expect(directive(policy, "style-src-attr")).toEqual(["'unsafe-inline'"]);
  });

  it("cannot be framed, frame anything, embed objects or change the base address", () => {
    expect(directive(policy, "frame-ancestors")).toEqual(["'none'"]);
    expect(directive(policy, "frame-src")).toEqual(["'none'"]);
    expect(directive(policy, "object-src")).toEqual(["'none'"]);
    expect(directive(policy, "base-uri")).toEqual(["'self'"]);
    expect(directive(policy, "form-action")).toEqual(["'self'"]);
  });

  it("lets pictures come from the site, data and blob (for the 3D scene) only", () => {
    expect(directive(policy, "img-src")).toEqual(["'self'", "data:", "blob:"]);
  });
});

describe("buildCsp (development)", () => {
  const policy = buildCsp({ nonce: "abc", dev: true });
  it("adds only what hot reload and React's debugging need", () => {
    expect(directive(policy, "script-src")).toContain("'unsafe-eval'");
    expect(directive(policy, "connect-src")).toContain("ws:");
    expect(directive(policy, "style-src")).toContain("'unsafe-inline'");
    expect(directive(policy, "frame-ancestors")).toEqual(["'none'"]);
  });
});

describe("makeNonce", () => {
  it("is unpredictable: different each time, and long enough", () => {
    const nonces = new Set(Array.from({ length: 50 }, makeNonce));
    expect(nonces.size).toBe(50);
    expect([...nonces][0]!.length).toBeGreaterThanOrEqual(22);
    expect([...nonces][0]).toMatch(/^[A-Za-z0-9+/=]+$/);
  });
});

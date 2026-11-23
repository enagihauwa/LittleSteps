import { describe, expect, it } from "vitest";

import nextConfig from "./next.config";

describe("next config headers", () => {
  it("sends no referrer from the reset-password page, because its address holds a secret", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const rule = rules.find((r) => r.source === "/reset-password");
    expect(rule?.headers).toContainEqual({ key: "Referrer-Policy", value: "no-referrer" });
  });

  it("sends the security headers on every page", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const all = rules.find((r) => r.source === "/:path*");
    const headers = Object.fromEntries((all?.headers ?? []).map((h) => [h.key, h.value]));
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    for (const power of ["camera", "microphone", "geolocation"]) {
      expect(headers["Permissions-Policy"]).toContain(`${power}=()`);
    }
  });

  it("lists the reset-password rule after the general one so that it wins", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    expect(rules.findIndex((r) => r.source === "/reset-password")).toBeGreaterThan(
      rules.findIndex((r) => r.source === "/:path*"),
    );
  });
});

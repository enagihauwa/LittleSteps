import { describe, expect, it } from "vitest";

import nextConfig from "./next.config";

describe("next config headers", () => {
  it("sends no referrer from the reset-password page, because its address holds a secret", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const rule = rules.find((r) => r.source === "/reset-password");
    expect(rule?.headers).toContainEqual({ key: "Referrer-Policy", value: "no-referrer" });
  });
});

import { describe, expect, it } from "vitest";

import { metadata, viewport } from "./layout";

describe("root layout configuration", () => {
  it("sets a title template so every page title ends with the product name", () => {
    expect(metadata.title).toEqual({ default: "LittleSteps", template: "%s | LittleSteps" });
    expect(typeof metadata.description).toBe("string");
  });

  it("keeps pinch-zoom enabled (accessibility)", () => {
    expect(viewport).toMatchObject({ width: "device-width", initialScale: 1 });
    expect(viewport).not.toHaveProperty("maximumScale");
    expect(viewport).not.toHaveProperty("userScalable");
  });
});

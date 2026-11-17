// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { CELEBRATION_MS, DURATION_MS, DURATION_VARS, EASE, EASE_VARS } from "./motion-tokens";

const css = readFileSync(fileURLToPath(new URL("../styles/tokens.css", import.meta.url)), "utf8");
const valueOf = (name: string): string => {
  const match = new RegExp(`${name}:\\s*([^;]+);`).exec(css);
  if (!match) throw new Error(`${name} is not in tokens.css`);
  return (match[1] as string).trim();
};

describe("motion tokens in JavaScript match tokens.css", () => {
  it.each(Object.entries(DURATION_VARS))("%s duration", (key, cssVar) => {
    expect(valueOf(cssVar)).toBe(`${DURATION_MS[key as keyof typeof DURATION_MS]}ms`);
  });

  it.each(Object.entries(EASE_VARS))("%s easing", (key, cssVar) => {
    const numbers = /cubic-bezier\(([^)]+)\)/.exec(valueOf(cssVar))?.[1]?.split(",").map(Number);
    expect(numbers).toEqual([...EASE[key as keyof typeof EASE]]);
  });
});

describe("the timing rules (docs/DESIGN_SYSTEM.md section 17)", () => {
  it("feedback is 150 to 400 ms", () => {
    for (const ms of [DURATION_MS.press, DURATION_MS.feedback, DURATION_MS.feedbackSlow]) {
      expect(ms).toBeGreaterThanOrEqual(150);
      expect(ms).toBeLessThanOrEqual(400);
    }
  });

  it("celebrations grow with the level and last at most 2 seconds", () => {
    expect(CELEBRATION_MS[1]).toBeLessThan(CELEBRATION_MS[2]);
    expect(CELEBRATION_MS[2]).toBeLessThan(CELEBRATION_MS[3]);
    expect(CELEBRATION_MS[3]).toBeLessThanOrEqual(2000);
  });
});

import { describe, expect, it } from "vitest";

import { createChallenge } from "./parent-gate";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe("createChallenge", () => {
  it("always has a correct answer among four different positive choices", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const c = createChallenge(seeded(seed));
      expect(new Set(c.options).size).toBe(4);
      expect(c.options).toContain(c.answer);
      expect(c.options.every((o) => Number.isInteger(o) && o > 0)).toBe(true);
      const [, a, b] = /What is (\d+) × (\d+)\?/.exec(c.question) ?? [];
      expect(Number(a) * Number(b)).toBe(c.answer);
      expect(Number(a)).toBeGreaterThanOrEqual(6);
      expect(Number(b)).toBeLessThanOrEqual(9);
    }
  });

  it("does not always put the answer in the same place", () => {
    const positions = new Set<number>();
    for (let seed = 1; seed <= 100; seed++) {
      const c = createChallenge(seeded(seed));
      positions.add(c.options.indexOf(c.answer));
    }
    expect(positions.size).toBeGreaterThan(1);
  });
});

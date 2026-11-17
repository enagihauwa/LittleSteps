import { describe, expect, it } from "vitest";

import {
  allowsFades,
  allowsLooping,
  allowsMovement,
  maxCelebrationLevel,
  type MotionLevel,
  motionLevel,
} from "./motion-level";

const LEVELS: MotionLevel[] = ["full", "calm", "off"];

describe("motionLevel", () => {
  it.each([
    [{ systemReduced: false, calmMode: false }, "full"],
    [{ systemReduced: false, calmMode: true }, "calm"],
    [{ systemReduced: true, calmMode: false }, "off"],
    [{ systemReduced: true, calmMode: true }, "off"],
  ] as const)("%j is %s", (input, expected) => expect(motionLevel(input)).toBe(expected));

  it("movement and looping only at full; fades unless off", () => {
    expect(LEVELS.map(allowsMovement)).toEqual([true, false, false]);
    expect(LEVELS.map(allowsLooping)).toEqual([true, false, false]);
    expect(LEVELS.map(allowsFades)).toEqual([true, true, false]);
  });

  it("celebrations shrink with the level", () => {
    expect(LEVELS.map(maxCelebrationLevel)).toEqual([3, 1, 0]);
  });
});

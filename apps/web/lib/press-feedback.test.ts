// @vitest-environment node
import { describe, expect, it } from "vitest";

import { PRESS_CALM, PRESS_FULL, PRESS_TRANSITION, pressFeedback } from "./motion-variants";

/** Same list as the variant tests: anything that moves, scales or spins. */
const MOVEMENT =
  /^(x|y|z|scale|scaleX|scaleY|rotate|rotateX|rotateY|rotateZ|skew|skewX|skewY|translate\w*)$/;

describe("press feedback", () => {
  it("squashes down when motion is allowed", () => {
    expect(PRESS_FULL).toMatchObject({ scale: 0.94, y: 3 });
    expect(pressFeedback(false)).toBe(PRESS_FULL);
  });

  it("only dims, with NO movement at all, when motion is reduced", () => {
    expect(Object.keys(PRESS_CALM).filter((key) => MOVEMENT.test(key))).toEqual([]);
    expect(Object.keys(PRESS_CALM)).toContain("opacity");
    expect(PRESS_CALM.opacity).toBeLessThan(1);
    expect(PRESS_CALM.opacity).toBeGreaterThanOrEqual(0.7); // still clearly readable while pressed
    expect(pressFeedback(true)).toBe(PRESS_CALM);
  });

  it("is quick (150 ms, the documented press token) so it never feels laggy", () => {
    expect(PRESS_TRANSITION.duration).toBe(0.15);
  });

  it("the full form really does move (so reducing it is meaningful)", () => {
    expect(Object.keys(PRESS_FULL).some((key) => MOVEMENT.test(key))).toBe(true);
  });
});

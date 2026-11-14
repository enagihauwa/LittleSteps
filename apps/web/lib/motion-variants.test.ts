// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { TargetAndTransition, Variant } from "framer-motion";
import { describe, expect, it } from "vitest";

import { parseTokens } from "@/styles/contrast";

import {
  CALM_VARIANTS,
  FULL_VARIANTS,
  MOTION_NAMES,
  type MotionName,
  motionVariants,
} from "./motion-variants";

/** Properties that make things MOVE, SCALE or SPIN. Calm animations may use none of them. */
const MOVEMENT =
  /^(x|y|z|scale|scaleX|scaleY|rotate|rotateX|rotateY|rotateZ|skew|skewX|skewY|translate\w*|perspective|pathLength)$/;

const tokens = parseTokens(
  readFileSync(fileURLToPath(new URL("../styles/tokens.css", import.meta.url)), "utf8"),
).primitives;
const ms = (name: string): number => Number.parseFloat(tokens[name] ?? "NaN");

function states(variants: Record<string, Variant>): TargetAndTransition[] {
  return Object.values(variants).map((v) => v as TargetAndTransition);
}

function animatedProperties(target: TargetAndTransition): string[] {
  return Object.keys(target).filter((key) => key !== "transition");
}

function duration(target: TargetAndTransition): number {
  const transition = target.transition as { duration?: number } | undefined;
  return transition?.duration ?? 0;
}

describe("shared motion variants", () => {
  it("defines the same named animations in full and calm form, each with rest and play states", () => {
    expect(Object.keys(FULL_VARIANTS).sort()).toEqual([...MOTION_NAMES].sort());
    expect(Object.keys(CALM_VARIANTS).sort()).toEqual([...MOTION_NAMES].sort());
    for (const name of MOTION_NAMES) {
      expect(Object.keys(FULL_VARIANTS[name] as object).sort()).toEqual(["play", "rest"]);
      expect(Object.keys(CALM_VARIANTS[name] as object).sort()).toEqual(["play", "rest"]);
    }
  });

  describe("calm (reduced-motion) form removes ALL translation, scale and rotation", () => {
    it.each(MOTION_NAMES)("%s uses no movement properties in any state", (name) => {
      for (const state of states(CALM_VARIANTS[name] as Record<string, Variant>)) {
        const movement = animatedProperties(state).filter((key) => MOVEMENT.test(key));
        expect(movement, `${name} calm form must be opacity-only`).toEqual([]);
      }
    });

    it.each(MOTION_NAMES)("%s still gives visible feedback (it animates opacity)", (name) => {
      const animated = states(CALM_VARIANTS[name] as Record<string, Variant>).flatMap(
        animatedProperties,
      );
      expect(animated).toContain("opacity");
    });
  });

  it("full forms really do move (so the calm form is a meaningful reduction)", () => {
    for (const name of MOTION_NAMES) {
      const properties = states(FULL_VARIANTS[name] as Record<string, Variant>).flatMap(
        animatedProperties,
      );
      expect(
        properties.some((key) => MOVEMENT.test(key)),
        `${name} full form should move`,
      ).toBe(true);
    }
  });

  describe("timing follows the design principles (docs/DESIGN_SYSTEM.md section 7)", () => {
    const feedback: MotionName[] = ["enter", "bounce", "wiggle"]; // celebrate has its own, longer limit

    it.each(feedback)(
      "%s feedback is short (0.4 s at most, the documented 150-400 ms range)",
      (name) => {
        const play = (FULL_VARIANTS[name] as Record<string, TargetAndTransition>)[
          "play"
        ] as TargetAndTransition;
        expect(duration(play)).toBeGreaterThan(0);
        expect(duration(play)).toBeLessThanOrEqual(0.4);
      },
    );

    it.each(MOTION_NAMES)("%s never exceeds the celebration limit in either form", (name) => {
      const limit = ms("--duration-celebrate") / 1000;
      for (const set of [FULL_VARIANTS, CALM_VARIANTS]) {
        for (const state of states(set[name] as Record<string, Variant>)) {
          expect(duration(state)).toBeLessThanOrEqual(limit);
        }
      }
      expect(limit).toBeLessThanOrEqual(2);
    });

    it.each(MOTION_NAMES)("%s calm form flashes at most 3 times per second", (name) => {
      for (const state of states(CALM_VARIANTS[name] as Record<string, Variant>)) {
        const opacity = (state as { opacity?: number | number[] }).opacity;
        if (!Array.isArray(opacity) || opacity.length < 3) continue;
        const cycles = (opacity.length - 1) / 2; // dim-and-return counts as one flash
        expect(cycles / duration(state)).toBeLessThanOrEqual(3);
      }
    });
  });

  it("selects the calm form exactly when motion is reduced", () => {
    for (const name of MOTION_NAMES) {
      expect(motionVariants(name, true)).toBe(CALM_VARIANTS[name]);
      expect(motionVariants(name, false)).toBe(FULL_VARIANTS[name]);
    }
  });
});

// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { TargetAndTransition, Variant } from "framer-motion";
import { describe, expect, it } from "vitest";

import { MASCOT_EXPRESSIONS } from "@/components/ui-child/Mascot";

import { AUDIO_MANIFEST } from "./audio/manifest";
import {
  CATEGORY_BACKGROUND,
  type CelebrationLevel,
  CELEBRATIONS,
  DRIFT,
  particlesFor,
  REACTION_CALM,
  REACTION_FULL,
  type ReactionMotion,
  REACTIONS,
} from "./delight";
import { CELEBRATION_MS } from "./motion-tokens";

const MOVEMENT = /^(x|y|z|scale|scaleX|scaleY|rotate|rotateX|rotateY|skew|translate\w*)$/;
const LEVELS: CelebrationLevel[] = [1, 2, 3];
const MOTIONS: ReactionMotion[] = ["bounce", "wiggle", "tilt", "breathe"];

const states = (variants: Record<string, Variant>) =>
  Object.values(variants).map((v) => v as TargetAndTransition);
const properties = (target: TargetAndTransition) =>
  Object.keys(target).filter((key) => key !== "transition");
const duration = (target: TargetAndTransition) =>
  (target.transition as { duration?: number } | undefined)?.duration ?? 0;

describe("celebrations", () => {
  it("have three levels that grow and last at most 2 seconds, matching the motion tokens", () => {
    expect(LEVELS.map((l) => CELEBRATIONS[l].ms)).toEqual([
      CELEBRATION_MS[1],
      CELEBRATION_MS[2],
      CELEBRATION_MS[3],
    ]);
    for (const level of LEVELS) expect(CELEBRATIONS[level].ms).toBeLessThanOrEqual(2000);
    expect(CELEBRATIONS[1].particles).toBeLessThan(CELEBRATIONS[2].particles);
    expect(CELEBRATIONS[2].particles).toBeLessThan(CELEBRATIONS[3].particles);
  });

  it("each has words, and a sound that ships with the app", () => {
    for (const level of LEVELS) {
      expect(CELEBRATIONS[level].caption.length).toBeGreaterThan(2);
      expect(Object.keys(AUDIO_MANIFEST)).toContain(CELEBRATIONS[level].sound);
    }
  });

  describe("pieces", () => {
    it.each(LEVELS)(
      "level %s: the right number, unique, from the same input every time",
      (level) => {
        const pieces = particlesFor(level);
        expect(pieces).toHaveLength(CELEBRATIONS[level].particles);
        expect(new Set(pieces.map((p) => p.id)).size).toBe(pieces.length);
        expect(particlesFor(level)).toEqual(pieces); // no randomness
      },
    );

    it.each(LEVELS)(
      "level %s: every piece finishes inside the celebration and stays near",
      (level) => {
        const spec = CELEBRATIONS[level];
        for (const p of particlesFor(level)) {
          expect(p.delay + p.duration).toBeLessThanOrEqual(spec.ms / 1000);
          expect(p.duration).toBeGreaterThan(0);
          expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(spec.radius + 30);
          expect(p.colour).toMatch(/^bg-rainbow-/);
        }
      },
    );
  });
});

describe("mascot reactions", () => {
  it("each uses a real expression, and has kind words", () => {
    for (const reaction of Object.values(REACTIONS)) {
      expect(MASCOT_EXPRESSIONS).toContain(reaction.expression);
      expect(reaction.caption.length).toBeGreaterThan(3);
    }
  });

  it("a wrong answer gets encouragement only: no sad face, no scolding words (ADR-010)", () => {
    expect(REACTIONS.encourage.expression).toBe("happy");
    for (const reaction of Object.values(REACTIONS)) {
      expect(reaction.caption).not.toMatch(/wrong|sorry|bad|fail|no!|oops|sad/i);
    }
  });

  it.each(MOTIONS)("%s: calm form uses no movement and still animates opacity", (name) => {
    for (const state of states(REACTION_CALM[name] as Record<string, Variant>)) {
      expect(properties(state).filter((k) => MOVEMENT.test(k))).toEqual([]);
    }
    const animated = states(REACTION_CALM[name] as Record<string, Variant>).flatMap(properties);
    expect(animated).toContain("opacity");
  });

  it.each(MOTIONS)("%s: the full form really moves", (name) => {
    const animated = states(REACTION_FULL[name] as Record<string, Variant>).flatMap(properties);
    expect(animated.some((k) => MOVEMENT.test(k))).toBe(true);
  });

  it.each(MOTIONS)(
    "%s: short, and never flashes more than 3 times a second (photosensitivity)",
    (name) => {
      for (const set of [REACTION_FULL, REACTION_CALM]) {
        const play = (set[name] as Record<string, TargetAndTransition>)["play"]!;
        expect(duration(play)).toBeGreaterThan(0);
        expect(duration(play)).toBeLessThanOrEqual(name === "breathe" ? 1.2 : 0.6);
        const opacity = (play as { opacity?: number[] }).opacity;
        if (Array.isArray(opacity)) {
          const flashes = (opacity.length - 1) / 2;
          expect(flashes / duration(play)).toBeLessThanOrEqual(3);
          // And never a hard black-and-white flicker: a dip to at most 20 per cent.
          expect(Math.min(...opacity)).toBeGreaterThanOrEqual(0.8);
        }
      }
    },
  );
});

describe("category backgrounds", () => {
  const css = readFileSync(fileURLToPath(new URL("../styles/tokens.css", import.meta.url)), "utf8");

  it("cover every category with a gradient that exists in the tokens", () => {
    expect(Object.keys(CATEGORY_BACKGROUND).sort()).toEqual([
      "alphabet",
      "animals",
      "colours-shapes",
      "numbers",
      "objects",
    ]);
    for (const utility of Object.values(CATEGORY_BACKGROUND)) {
      const token = `--background-image-${utility.replace(/^bg-/, "")}`;
      expect(css, token).toContain(`${token}:`);
    }
  });

  it("drifts for a few seconds once, not as a loop that cannot be stopped", () => {
    expect(DRIFT.seconds).toBeLessThanOrEqual(5);
    expect(Math.abs(DRIFT.near)).toBeGreaterThan(Math.abs(DRIFT.far)); // nearer moves further: parallax
  });
});

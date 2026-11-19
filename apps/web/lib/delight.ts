import type { Variants } from "framer-motion";

import type { MascotExpression } from "@/components/ui-child";

import { CELEBRATION_MS, DURATION_MS } from "./motion-tokens";

/**
 * The delight kit's shared definitions (docs/DESIGN_SYSTEM.md section 17): what each
 * celebration level and mascot reaction means, with its caption, sound and timing. Components
 * read from here so every screen gets the same moments.
 */

export type CelebrationLevel = 1 | 2 | 3;

export interface CelebrationSpec {
  /** Key in the audio manifest (a sound that already ships). */
  sound: "chime" | "pop" | "sparkle";
  /** Written words, always shown: audio and motion are never the only channel. */
  caption: string;
  /** How long it lasts, in milliseconds (at most 2000). */
  ms: number;
  /** Small pieces flying out. */
  particles: number;
  /** How far they travel, in pixels. */
  radius: number;
  /** Lottie animations that join in. */
  lottie: ("star-burst" | "sparkles")[];
}

export const CELEBRATIONS: Record<CelebrationLevel, CelebrationSpec> = {
  1: {
    sound: "chime",
    caption: "Yes!",
    ms: CELEBRATION_MS[1],
    particles: 6,
    radius: 46,
    lottie: [],
  },
  2: {
    sound: "pop",
    caption: "Well done!",
    ms: CELEBRATION_MS[2],
    particles: 10,
    radius: 80,
    lottie: ["star-burst"],
  },
  3: {
    sound: "sparkle",
    caption: "You earned a badge!",
    ms: CELEBRATION_MS[3],
    particles: 16,
    radius: 120,
    lottie: ["star-burst", "sparkles"],
  },
};

const PARTICLE_COLOURS = [
  "bg-rainbow-coral",
  "bg-rainbow-orange",
  "bg-rainbow-yellow",
  "bg-rainbow-green",
  "bg-rainbow-blue",
  "bg-rainbow-violet",
] as const;

export interface Particle {
  id: number;
  x: number;
  y: number;
  /** Seconds before it starts. */
  delay: number;
  /** Seconds it takes. */
  duration: number;
  colour: (typeof PARTICLE_COLOURS)[number];
}

/**
 * Where each piece goes, worked out from the level alone (no randomness, so server and browser
 * agree and tests are exact). Pieces fan out around a circle; bigger levels let them drift down a
 * little like confetti.
 */
export function particlesFor(level: CelebrationLevel): Particle[] {
  const spec = CELEBRATIONS[level];
  const seconds = spec.ms / 1000;
  return Array.from({ length: spec.particles }, (_, id) => {
    const angle = (id / spec.particles) * Math.PI * 2;
    const reach = spec.radius * (id % 2 === 0 ? 1 : 0.7);
    const delay = (id % 3) * 0.05;
    return {
      id,
      x: Math.round(Math.cos(angle) * reach),
      y: Math.round(Math.sin(angle) * reach + (level === 3 ? 28 : 0)),
      delay,
      duration: seconds - delay - 0.05,
      colour: PARTICLE_COLOURS[id % PARTICLE_COLOURS.length]!,
    };
  });
}

export type Reaction = "cheer" | "think" | "encourage" | "sleepy";

export interface ReactionSpec {
  expression: MascotExpression;
  /** Words shown with it. Wrong answers get encouragement, never a sad face (ADR-010). */
  caption: string;
  variant: ReactionMotion;
}

export const REACTIONS: Record<Reaction, ReactionSpec> = {
  cheer: { expression: "cheer", caption: "Well done!", variant: "bounce" },
  think: { expression: "thinking", caption: "Hmm, let us see...", variant: "tilt" },
  encourage: { expression: "happy", caption: "Nearly! Try again.", variant: "wiggle" },
  sleepy: { expression: "sleepy", caption: "Time for a rest?", variant: "breathe" },
};

export type ReactionMotion = "bounce" | "wiggle" | "tilt" | "breathe";

/** Full forms move; calm forms only fade (and never flash more than 3 times a second). */
export const REACTION_FULL: Record<ReactionMotion, Variants> = {
  bounce: {
    rest: { scale: 1, y: 0 },
    play: {
      scale: [1, 1.12, 0.96, 1],
      y: [0, -12, 0, 0],
      transition: { duration: DURATION_MS.feedbackSlow / 1000 },
    },
  },
  wiggle: {
    rest: { rotate: 0 },
    play: {
      rotate: [0, -6, 6, -4, 4, 0],
      transition: { duration: DURATION_MS.feedbackSlow / 1000 },
    },
  },
  tilt: {
    rest: { rotate: 0 },
    play: { rotate: [0, -5, 0], transition: { duration: DURATION_MS.feedbackSlow / 1000 } },
  },
  breathe: {
    rest: { scale: 1 },
    play: { scale: [1, 1.04, 1], transition: { duration: DURATION_MS.celebrate2 / 1000 } },
  },
};

export const REACTION_CALM: Record<ReactionMotion, Variants> = {
  bounce: { rest: { opacity: 1 }, play: { opacity: [1, 0.8, 1], transition: { duration: 0.6 } } },
  wiggle: { rest: { opacity: 1 }, play: { opacity: [1, 0.8, 1], transition: { duration: 0.6 } } },
  tilt: { rest: { opacity: 1 }, play: { opacity: [1, 0.85, 1], transition: { duration: 0.6 } } },
  breathe: { rest: { opacity: 1 }, play: { opacity: [1, 0.9, 1], transition: { duration: 1.2 } } },
};

export type CategoryKey = "alphabet" | "numbers" | "colours-shapes" | "animals" | "objects";

/** Which soft background each category uses (all are decoration behind a solid panel). */
export const CATEGORY_BACKGROUND: Record<CategoryKey, string> = {
  alphabet: "bg-gradient-sunrise",
  numbers: "bg-gradient-sky",
  "colours-shapes": "bg-gradient-sky",
  animals: "bg-gradient-meadow",
  objects: "bg-gradient-sunrise",
};

/** Slow drift of background shapes at two depths (parallax): one pass of a few seconds, no loop. */
export const DRIFT = {
  seconds: 5,
  near: -34,
  far: -14,
} as const;

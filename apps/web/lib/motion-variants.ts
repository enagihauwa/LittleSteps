import type { Variants } from "framer-motion";

/**
 * Shared animation variants (docs/DESIGN_SYSTEM.md section 7). Every animation has two forms:
 *
 *   - FULL: playful movement (bounce, wiggle, scale) for children who can enjoy it.
 *   - CALM: opacity only. No translation, scale or rotation, for people who reduce motion
 *     (system setting or in-app calm mode).
 *
 * Both use the states "rest" and "play". Principles: motion confirms an action and never blocks
 * it; feedback is short (<= 0.4 s); celebrations <= 1.8 s; nothing flashes more than 3 times a
 * second. Tests check all of this (lib/motion-variants.test.ts).
 */

export const MOTION_NAMES = ["enter", "bounce", "wiggle", "celebrate"] as const;
export type MotionName = (typeof MOTION_NAMES)[number];

export const FULL_VARIANTS: Record<MotionName, Variants> = {
  /** A screen or element arriving. */
  enter: {
    rest: { opacity: 0, y: 16 },
    play: { opacity: 1, y: 0, transition: { duration: 0.25, ease: "easeOut" } },
  },
  /** Positive feedback: a happy hop. */
  bounce: {
    rest: { scale: 1, y: 0 },
    play: { scale: [1, 1.12, 0.96, 1], y: [0, -12, 0, 0], transition: { duration: 0.4 } },
  },
  /** Gentle "try again": a soft side-to-side shake, never harsh. */
  wiggle: {
    rest: { rotate: 0, x: 0 },
    play: {
      rotate: [0, -6, 6, -4, 4, 0],
      x: [0, -4, 4, -2, 2, 0],
      transition: { duration: 0.4 },
    },
  },
  /** Stars and badges. */
  celebrate: {
    rest: { scale: 1, rotate: 0 },
    play: { scale: [1, 1.25, 1], rotate: [0, -8, 8, 0], transition: { duration: 1.2 } },
  },
};

export const CALM_VARIANTS: Record<MotionName, Variants> = {
  enter: {
    rest: { opacity: 0 },
    play: { opacity: 1, transition: { duration: 0.2 } },
  },
  // A single slow, subtle dim-and-return (0.6 s = under 2 per second).
  bounce: {
    rest: { opacity: 1 },
    play: { opacity: [1, 0.75, 1], transition: { duration: 0.6 } },
  },
  wiggle: {
    rest: { opacity: 1 },
    play: { opacity: [1, 0.75, 1], transition: { duration: 0.6 } },
  },
  celebrate: {
    rest: { opacity: 1 },
    play: { opacity: [1, 0.8, 1], transition: { duration: 0.9 } },
  },
};

/** Returns the right form of an animation for the current preference. */
export function motionVariants(name: MotionName, reduced: boolean): Variants {
  return (reduced ? CALM_VARIANTS : FULL_VARIANTS)[name];
}

/**
 * Feedback while a big button or tile is pressed. Full: it squashes down like a real button.
 * Calm: opacity only (no movement). Used as Framer Motion's `whileTap`.
 */
export const PRESS_FULL = { scale: 0.94, y: 3 } as const;
export const PRESS_CALM = { opacity: 0.8 } as const;
export const PRESS_TRANSITION = { duration: 0.15 } as const;

export function pressFeedback(reduced: boolean): typeof PRESS_FULL | typeof PRESS_CALM {
  return reduced ? PRESS_CALM : PRESS_FULL;
}

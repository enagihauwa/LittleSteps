/**
 * How much movement to play. Decided from the device setting and the in-app calm mode:
 *
 *   full  neither is on: every motion in the language (docs/DESIGN_SYSTEM.md section 17).
 *   calm  a parent turned calm mode on: fades only, nothing loops, celebrations stay small.
 *   off   the device asks for reduced motion: nothing moves; show the still frame.
 *
 * Meaning never depends on motion: captions, text and still frames are always there.
 */
export type MotionLevel = "full" | "calm" | "off";

export function motionLevel(input: { systemReduced: boolean; calmMode: boolean }): MotionLevel {
  if (input.systemReduced) return "off";
  return input.calmMode ? "calm" : "full";
}

/** Squash, bounce, wiggle, parallax: movement through space. */
export const allowsMovement = (level: MotionLevel): boolean => level === "full";

/** Opacity changes (fades, a soft pulse). */
export const allowsFades = (level: MotionLevel): boolean => level !== "off";

/** Idle animation that repeats (bobbing, drifting clouds). */
export const allowsLooping = (level: MotionLevel): boolean => level === "full";

/** The biggest celebration to play: 1 sparkle, 2 burst, 3 full; 0 means none (a still star). */
export const maxCelebrationLevel = (level: MotionLevel): 0 | 1 | 2 | 3 =>
  level === "full" ? 3 : level === "calm" ? 1 : 0;

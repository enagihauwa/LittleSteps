/**
 * The motion timing and easing tokens as numbers, for code that animates in JavaScript (Framer
 * Motion). styles/tokens.css is the source of truth; lib/motion-tokens.test.ts fails if these
 * drift from it. Rationale and rules: docs/DESIGN_SYSTEM.md section 17.
 */
export const DURATION_MS = {
  press: 150,
  feedback: 250,
  feedbackSlow: 400,
  transition: 300,
  celebrate1: 600,
  celebrate2: 1200,
  celebrate3: 1800,
  idleBob: 3200,
  idleDrift: 24000,
} as const;

/** CSS variable behind each duration, used by the drift test. */
export const DURATION_VARS: Record<keyof typeof DURATION_MS, string> = {
  press: "--duration-press",
  feedback: "--duration-feedback",
  feedbackSlow: "--duration-feedback-slow",
  transition: "--duration-transition",
  celebrate1: "--duration-celebrate-1",
  celebrate2: "--duration-celebrate-2",
  celebrate3: "--duration-celebrate",
  idleBob: "--duration-idle-bob",
  idleDrift: "--duration-idle-drift",
};

/** Cubic-bezier control points (the form Framer Motion takes). */
export const EASE = {
  bounce: [0.34, 1.56, 0.64, 1],
  soft: [0.4, 0, 0.2, 1],
  outSoft: [0, 0, 0.2, 1],
} as const;

export const EASE_VARS: Record<keyof typeof EASE, string> = {
  bounce: "--ease-bounce",
  soft: "--ease-soft",
  outSoft: "--ease-out-soft",
};

/** The three celebration sizes: 1 a sparkle, 2 a burst, 3 a full celebration. */
export const CELEBRATION_MS = {
  1: DURATION_MS.celebrate1,
  2: DURATION_MS.celebrate2,
  3: DURATION_MS.celebrate3,
} as const;

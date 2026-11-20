import { type FeedbackKind, pickPhrase } from "@littlesteps/shared";

/**
 * What the child has been told about the question in front of them, as plain data (no React),
 * so the rules can be tested exactly:
 *
 *   first miss  -> "retry"   a soft nudge to try again
 *   second miss -> "hint"    the right answer gently glows
 *   third miss  -> "reveal"  the right answer is shown and the child taps it to go on
 *   right answer-> "success"
 *
 * A miss is counted at most three times per question: after the reveal nothing more is counted,
 * so a child who taps around is never "punished". Nothing here subtracts anything.
 */
export type FeedbackStatus = "idle" | "success" | "retry" | "hint" | "reveal";

export interface FeedbackState {
  status: FeedbackStatus;
  /** Wrong tries on this question (0 to 3). */
  misses: number;
  /** 1 once the hint has been given. */
  hints: number;
  /** True once the answer was shown to the child. */
  revealed: boolean;
  /** The words to show and say now. */
  message: string;
  /** The last phrase index used for each kind, so the same words never repeat in a row. */
  lastPhrase: Partial<Record<FeedbackKind, number>>;
}

export const MAX_MISSES = 3;

export const initialFeedback: FeedbackState = {
  status: "idle",
  misses: 0,
  hints: 0,
  revealed: false,
  message: "",
  lastPhrase: {},
};

/** The right answer should glow after the hint, and stay glowing after the reveal. */
export const highlightsAnswer = (state: FeedbackState): boolean =>
  state.status === "hint" ||
  state.status === "reveal" ||
  (state.revealed && state.status !== "success");

function say(state: FeedbackState, kind: FeedbackKind, roll: number) {
  const { index, text } = pickPhrase(kind, roll, state.lastPhrase[kind] ?? null);
  return { message: text, lastPhrase: { ...state.lastPhrase, [kind]: index } };
}

/**
 * The child chose an answer. `roll` (0 up to 1) picks the words, so tests choose exactly and the
 * app passes Math.random().
 */
export function answer(state: FeedbackState, correct: boolean, roll: number): FeedbackState {
  if (correct) {
    return { ...state, status: "success", ...say(state, "success", roll) };
  }
  // Already shown the answer: keep showing it, count nothing more.
  if (state.misses >= MAX_MISSES) {
    return { ...state, status: "reveal", revealed: true, ...say(state, "reveal", roll) };
  }
  const misses = state.misses + 1;
  if (misses === 1) {
    return { ...state, misses, status: "retry", ...say(state, "retry", roll) };
  }
  if (misses === 2) {
    return { ...state, misses, status: "hint", hints: 1, ...say(state, "hint", roll) };
  }
  return { ...state, misses, status: "reveal", revealed: true, ...say(state, "reveal", roll) };
}

/** A new question: counts and words start again. */
export const nextQuestion = (): FeedbackState => initialFeedback;

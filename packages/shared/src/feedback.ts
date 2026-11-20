/**
 * The words the app says to a child after an answer (TKT-050). One bank for every activity, so
 * the tone is the same everywhere: warm, short, never negative. The banned-word test
 * (feedback.test.ts) scans every phrase, so a careless edit cannot bring in a harsh word.
 */
export const FEEDBACK_PHRASES = {
  /** After a right answer. */
  success: [
    "Great job!",
    "You did it!",
    "Well done!",
    "Hooray!",
    "Super!",
    "Wonderful!",
    "Brilliant!",
    "Yes! That's it!",
  ],
  /** After the first miss: a soft nudge to have another go. */
  retry: ["Try again!", "Nearly! Have another go.", "Almost! Try once more.", "Let's try again!"],
  /** After the second miss: the right answer gently glows. */
  hint: ["Look closely. Can you spot it?", "Here is a clue!", "Take a look at the glowing one."],
  /** After the third miss: we show it and move on together. */
  reveal: [
    "Here it is! Tap it to go on.",
    "Let's look together. Tap the glowing one.",
    "This one! Tap it to keep going.",
  ],
} as const;

export type FeedbackKind = keyof typeof FEEDBACK_PHRASES;

/** Words that must never appear in what a child is told (whole words, any case). */
export const BANNED_FEEDBACK_WORDS = [
  "wrong",
  "incorrect",
  "bad",
  "fail",
  "failed",
  "no",
  "nope",
  "lose",
  "lost",
  "loser",
  "sorry",
  "stupid",
  "silly",
  "mistake",
  "error",
  "cross",
  "sad",
  "poor",
  "terrible",
  "worse",
  "never",
] as const;

/**
 * Picks a phrase from a bank. `roll` is a number from 0 up to (not including) 1, so a test can
 * choose exactly; `previous` is the index used last, which is never picked again in a row.
 */
export function pickPhrase(
  kind: FeedbackKind,
  roll: number,
  previous: number | null = null,
): { index: number; text: string } {
  const bank = FEEDBACK_PHRASES[kind];
  const choices = bank.map((_, i) => i).filter((i) => i !== previous);
  const pool = choices.length > 0 ? choices : bank.map((_, i) => i);
  const clamped = Math.min(Math.max(roll, 0), 0.999999);
  const index = pool[Math.floor(clamped * pool.length)] as number;
  return { index, text: bank[index] as string };
}

export interface GateChallenge {
  question: string;
  /** The answer choices, shuffled. */
  options: number[];
  answer: number;
}

/** How long the button must be held, in milliseconds. */
export const GATE_HOLD_MS = 1500;

/**
 * A multiplication question for adults (6 to 9 times 6 to 9) with four different choices. A
 * toddler cannot answer it; it is a barrier against accidental exits, not a security boundary
 * (docs/SECURITY.md section 5). `random` can be replaced in tests.
 */
export function createChallenge(random: () => number = Math.random): GateChallenge {
  const pick = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const a = pick(6, 9);
  const b = pick(6, 9);
  const answer = a * b;
  const options = new Set<number>([answer]);
  while (options.size < 4) {
    // Plausible wrong answers: near misses from the neighbouring times tables.
    const wrong = (a + pick(-1, 1)) * (b + pick(-2, 2));
    if (wrong > 0) options.add(wrong);
    else options.add(answer + options.size);
  }
  const shuffled = [...options];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j] as number, shuffled[i] as number];
  }
  return { question: `What is ${a} × ${b}?`, options: shuffled, answer };
}

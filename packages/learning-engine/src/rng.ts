/** A function that returns a number from 0 up to (not including) 1, like Math.random. */
export type Rng = () => number;

/**
 * A seeded random generator (mulberry32): the same seed always gives the same sequence, so a
 * plan can be reproduced exactly. The engine never calls Math.random itself.
 */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A new array in random order (Fisher-Yates). The input is left alone. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** A whole number from 0 up to (not including) `n`. */
export function randomInt(n: number, rng: Rng): number {
  return n <= 1 ? 0 : Math.min(n - 1, Math.floor(rng() * n));
}

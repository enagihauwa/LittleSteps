/**
 * Pictures content may use, by key. Until illustrated artwork replaces them, each picture is an
 * emoji drawn by the device's own font (no files, no licence to track; see docs/ASSET_LICENSES.md).
 * `label` is the words for the picture (its text equivalent). The web app resolves a media key
 * through this table; content only ever stores the key.
 */
export interface MediaAsset {
  emoji: string;
  label: string;
}

/** One familiar object for each letter, A to Z (TKT-037). */
export const ALPHABET_WORDS: Record<string, { word: string; key: string; emoji: string }> = {
  a: { word: "apple", key: "alphabet.apple", emoji: "🍎" },
  b: { word: "ball", key: "alphabet.ball", emoji: "⚽" },
  c: { word: "cat", key: "alphabet.cat", emoji: "🐱" },
  d: { word: "dog", key: "alphabet.dog", emoji: "🐶" },
  e: { word: "elephant", key: "alphabet.elephant", emoji: "🐘" },
  f: { word: "fish", key: "alphabet.fish", emoji: "🐟" },
  g: { word: "goat", key: "alphabet.goat", emoji: "🐐" },
  h: { word: "hen", key: "alphabet.hen", emoji: "🐔" },
  i: { word: "ice cream", key: "alphabet.ice-cream", emoji: "🍦" },
  j: { word: "jeep", key: "alphabet.jeep", emoji: "🚙" },
  k: { word: "kite", key: "alphabet.kite", emoji: "🪁" },
  l: { word: "lion", key: "alphabet.lion", emoji: "🦁" },
  m: { word: "mango", key: "alphabet.mango", emoji: "🥭" },
  n: { word: "nose", key: "alphabet.nose", emoji: "👃" },
  o: { word: "orange", key: "alphabet.orange", emoji: "🍊" },
  p: { word: "pineapple", key: "alphabet.pineapple", emoji: "🍍" },
  q: { word: "queen", key: "alphabet.queen", emoji: "👸" },
  r: { word: "rabbit", key: "alphabet.rabbit", emoji: "🐰" },
  s: { word: "sun", key: "alphabet.sun", emoji: "☀️" },
  t: { word: "tree", key: "alphabet.tree", emoji: "🌳" },
  u: { word: "umbrella", key: "alphabet.umbrella", emoji: "☂️" },
  v: { word: "van", key: "alphabet.van", emoji: "🚐" },
  w: { word: "watermelon", key: "alphabet.watermelon", emoji: "🍉" },
  x: { word: "X-ray", key: "alphabet.x-ray", emoji: "🩻" },
  y: { word: "yam", key: "alphabet.yam", emoji: "🍠" },
  z: { word: "zebra", key: "alphabet.zebra", emoji: "🦓" },
};

export const MEDIA_ASSETS: Record<string, MediaAsset> = Object.fromEntries(
  Object.values(ALPHABET_WORDS).map((w) => [w.key, { emoji: w.emoji, label: w.word }]),
);

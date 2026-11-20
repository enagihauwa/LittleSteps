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

/**
 * How to SAY each letter's name, as plain words the speech engine reads reliably (a lone "A" or
 * "I" is often read as a word, and "Q" or "Z" differently by region). The card shows the letter;
 * this is only what is spoken, before the keyword: "ay. A is for apple". Zed, as in Nigerian and
 * British English.
 */
export const LETTER_NAMES_SPOKEN: Record<string, string> = {
  a: "ay",
  b: "bee",
  c: "see",
  d: "dee",
  e: "ee",
  f: "eff",
  g: "jee",
  h: "aitch",
  i: "eye",
  j: "jay",
  k: "kay",
  l: "el",
  m: "em",
  n: "en",
  o: "oh",
  p: "pee",
  q: "queue",
  r: "ar",
  s: "ess",
  t: "tee",
  u: "you",
  v: "vee",
  w: "double you",
  x: "ex",
  y: "why",
  z: "zed",
};

/** The number words one to twenty (index 0 is "one"). */
export const NUMBER_WORDS = [
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
] as const;

/** Things to count (TKT-038). The picture is shown once per thing counted. */
export const COUNTING_OBJECTS = [
  { key: "numbers.star", emoji: "⭐", singular: "star", plural: "stars" },
  { key: "numbers.apple", emoji: "🍎", singular: "apple", plural: "apples" },
  { key: "numbers.balloon", emoji: "🎈", singular: "balloon", plural: "balloons" },
  { key: "numbers.duck", emoji: "🦆", singular: "duck", plural: "ducks" },
  { key: "numbers.flower", emoji: "🌸", singular: "flower", plural: "flowers" },
  { key: "numbers.car", emoji: "🚗", singular: "car", plural: "cars" },
] as const;

/**
 * Colours (TKT-039): a coloured swatch and one familiar object of that colour. The colour is
 * always written as a word as well, so it is never the only cue.
 */
export const COLOURS = [
  {
    name: "red",
    key: "colours.red",
    emoji: "🔴",
    object: { key: "alphabet.apple", emoji: "🍎", word: "apple" },
  },
  {
    name: "blue",
    key: "colours.blue",
    emoji: "🔵",
    object: { key: "colours.blueberries", emoji: "🫐", word: "blueberries" },
  },
  {
    name: "yellow",
    key: "colours.yellow",
    emoji: "🟡",
    object: { key: "colours.banana", emoji: "🍌", word: "banana" },
  },
  {
    name: "green",
    key: "colours.green",
    emoji: "🟢",
    object: { key: "colours.frog", emoji: "🐸", word: "frog" },
  },
  {
    name: "orange",
    key: "colours.orange",
    emoji: "🟠",
    object: { key: "colours.carrot", emoji: "🥕", word: "carrot" },
  },
  {
    name: "purple",
    key: "colours.purple",
    emoji: "🟣",
    object: { key: "colours.grapes", emoji: "🍇", word: "grapes" },
  },
] as const;

/** Shapes are plain dark glyphs, so they never depend on colour. */
export const SHAPES = [
  { name: "circle", key: "shapes.circle", glyph: "●" },
  { name: "square", key: "shapes.square", glyph: "■" },
  { name: "triangle", key: "shapes.triangle", glyph: "▲" },
  { name: "rectangle", key: "shapes.rectangle", glyph: "▬" },
  { name: "star", key: "shapes.star", glyph: "★" },
  { name: "heart", key: "shapes.heart", glyph: "♥\uFE0E" },
] as const;

/** Things to sort by colour or by shape (TKT-039). */
export const SORT_ITEMS = {
  red: [
    { key: "alphabet.apple", emoji: "🍎", word: "apple" },
    { key: "colours.strawberry", emoji: "🍓", word: "strawberry" },
  ],
  blue: [
    { key: "colours.blueberries", emoji: "🫐", word: "blueberries" },
    { key: "colours.whale", emoji: "🐋", word: "whale" },
  ],
  yellow: [
    { key: "colours.banana", emoji: "🍌", word: "banana" },
    { key: "colours.sunflower", emoji: "🌻", word: "sunflower" },
  ],
  circle: [
    { key: "alphabet.ball", emoji: "⚽", word: "ball" },
    { key: "shapes.cookie", emoji: "🍪", word: "cookie" },
  ],
  square: [
    { key: "shapes.gift", emoji: "🎁", word: "gift" },
    { key: "shapes.dice", emoji: "🎲", word: "dice" },
  ],
  triangle: [
    { key: "shapes.pizza", emoji: "🍕", word: "pizza slice" },
    { key: "shapes.mountain", emoji: "⛰️", word: "mountain" },
  ],
} as const;

/**
 * Twelve animals in three groups (TKT-040). `sound` is the written sound ("Moo"): it is the
 * visual caption and the words the app speaks. No recorded clips are bundled yet (docs/ASSET_LICENSES.md).
 */
export const ANIMAL_GROUPS = ["farm", "pets", "wild"] as const;
export const ANIMALS = [
  { name: "cow", group: "farm", key: "animals.cow", emoji: "🐄", sound: "Moo" },
  { name: "pig", group: "farm", key: "animals.pig", emoji: "🐖", sound: "Oink" },
  { name: "sheep", group: "farm", key: "animals.sheep", emoji: "🐑", sound: "Baa" },
  { name: "horse", group: "farm", key: "animals.horse", emoji: "🐴", sound: "Neigh" },
  { name: "dog", group: "pets", key: "animals.dog", emoji: "🐶", sound: "Woof" },
  { name: "cat", group: "pets", key: "animals.cat", emoji: "🐱", sound: "Meow" },
  { name: "bird", group: "pets", key: "animals.bird", emoji: "🐦", sound: "Tweet" },
  { name: "mouse", group: "pets", key: "animals.mouse", emoji: "🐭", sound: "Squeak" },
  { name: "lion", group: "wild", key: "animals.lion", emoji: "🦁", sound: "Roar" },
  { name: "elephant", group: "wild", key: "animals.elephant", emoji: "🐘", sound: "Toot" },
  { name: "monkey", group: "wild", key: "animals.monkey", emoji: "🐵", sound: "Ooh ooh" },
  { name: "snake", group: "wild", key: "animals.snake", emoji: "🐍", sound: "Hiss" },
] as const;

/** Fruits and vegetables (TKT-041). `kind` is the right answer when sorting. */
export const FRUIT_VEG = [
  { name: "apple", key: "objects.apple", emoji: "🍎", kind: "fruit" },
  { name: "banana", key: "objects.banana", emoji: "🍌", kind: "fruit" },
  { name: "mango", key: "objects.mango", emoji: "🥭", kind: "fruit" },
  { name: "grapes", key: "objects.grapes", emoji: "🍇", kind: "fruit" },
  { name: "carrot", key: "objects.carrot", emoji: "🥕", kind: "vegetable" },
  { name: "corn", key: "objects.corn", emoji: "🌽", kind: "vegetable" },
  { name: "potato", key: "objects.potato", emoji: "🥔", kind: "vegetable" },
  { name: "broccoli", key: "objects.broccoli", emoji: "🥦", kind: "vegetable" },
] as const;

/** Things around the house (TKT-041). */
export const HOUSEHOLD = [
  { name: "cup", key: "objects.cup", emoji: "☕" },
  { name: "spoon", key: "objects.spoon", emoji: "🥄" },
  { name: "bed", key: "objects.bed", emoji: "🛏️" },
  { name: "chair", key: "objects.chair", emoji: "🪑" },
  { name: "door", key: "objects.door", emoji: "🚪" },
  { name: "clock", key: "objects.clock", emoji: "🕐" },
  { name: "book", key: "objects.book", emoji: "📖" },
  { name: "bucket", key: "objects.bucket", emoji: "🪣" },
] as const;

/** Neutral, age-appropriate body parts (TKT-041). `plural` picks "These are" over "This is". */
export const BODY_PARTS = [
  { name: "head", key: "body.head", emoji: "🙂", plural: false },
  { name: "hands", key: "body.hands", emoji: "✋", plural: true },
  { name: "feet", key: "body.feet", emoji: "🦶", plural: true },
  { name: "eyes", key: "body.eyes", emoji: "👀", plural: true },
  { name: "ears", key: "body.ears", emoji: "👂", plural: true },
  { name: "nose", key: "body.nose", emoji: "👃", plural: false },
  { name: "mouth", key: "body.mouth", emoji: "👄", plural: false },
  { name: "tummy", key: "body.tummy", emoji: "👕", plural: false },
] as const;

/** Ways to travel (TKT-041). `where` is the right answer when sorting. */
export const TRANSPORT = [
  { name: "car", key: "transport.car", emoji: "🚗", where: "land" },
  { name: "bus", key: "transport.bus", emoji: "🚌", where: "land" },
  { name: "bicycle", key: "transport.bicycle", emoji: "🚲", where: "land" },
  { name: "train", key: "transport.train", emoji: "🚆", where: "land" },
  { name: "aeroplane", key: "transport.aeroplane", emoji: "✈️", where: "air" },
  { name: "helicopter", key: "transport.helicopter", emoji: "🚁", where: "air" },
  { name: "boat", key: "transport.boat", emoji: "⛵", where: "water" },
  { name: "ship", key: "transport.ship", emoji: "🚢", where: "water" },
] as const;

export const MEDIA_ASSETS: Record<string, MediaAsset> = Object.fromEntries([
  ...Object.values(ALPHABET_WORDS).map((w) => [w.key, { emoji: w.emoji, label: w.word }]),
  ...COUNTING_OBJECTS.map((o) => [o.key, { emoji: o.emoji, label: o.singular }]),
  ...COLOURS.flatMap((c) => [
    [c.key, { emoji: c.emoji, label: c.name }],
    [c.object.key, { emoji: c.object.emoji, label: c.object.word }],
  ]),
  ...SHAPES.map((sh) => [sh.key, { emoji: sh.glyph, label: sh.name }]),
  ...ANIMALS.map((an) => [an.key, { emoji: an.emoji, label: an.name }]),
  ...[...FRUIT_VEG, ...HOUSEHOLD, ...BODY_PARTS, ...TRANSPORT].map((o) => [
    o.key,
    { emoji: o.emoji, label: o.name },
  ]),
  ...Object.values(SORT_ITEMS).flatMap((items) =>
    items.map((i) => [i.key, { emoji: i.emoji, label: i.word }]),
  ),
]);

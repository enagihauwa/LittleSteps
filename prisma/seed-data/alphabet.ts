import { ALPHABET_WORDS, type SeedContent } from "@littlesteps/shared";

type Category = SeedContent["categories"][number];
type Lesson = Category["lessons"][number];

const LETTERS = Object.keys(ALPHABET_WORDS);
const word = (letter: string) => ALPHABET_WORDS[letter]!;

/** Nine lessons: eight of three letters and a last one with Y and Z. */
const GROUPS = [
  ["a", "b", "c"],
  ["d", "e", "f"],
  ["g", "h", "i"],
  ["j", "k", "l"],
  ["m", "n", "o"],
  ["p", "q", "r"],
  ["s", "t", "u"],
  ["v", "w", "x"],
  ["y", "z"],
];

function lesson(letters: string[], index: number): Lesson {
  const upper = (l: string) => l.toUpperCase();
  const range = `${upper(letters[0]!)} to ${upper(letters[letters.length - 1]!)}`;
  return {
    slug: `${letters[0]}-to-${letters[letters.length - 1]}`,
    title: `Letters ${range}`,
    minAgeGroup: "AGE_2",
    sortOrder: index + 1,
    activities: [
      {
        type: "FLASHCARD",
        title: `Meet the letters ${range}`,
        instruction: "Tap a card to hear the letter",
        config: { autoSpeak: false },
        sortOrder: 1,
        questions: letters.map((l, i) => ({
          prompt: `${upper(l)} is for ${word(l).word}`,
          mediaKey: word(l).key,
          sortOrder: i + 1,
          options: [],
        })),
      },
      {
        type: "PICTURE_RECOGNITION",
        title: "Find the picture",
        instruction: "Tap the picture that starts with the letter",
        config: { shuffleOptions: true },
        sortOrder: 2,
        questions: letters.map((l, i) => {
          const at = LETTERS.indexOf(l);
          // Two pictures from other letters, so exactly one starts with this letter.
          const others = [LETTERS[(at + 9) % 26]!, LETTERS[(at + 17) % 26]!];
          const choices = [l, ...others].map((letter) => ({
            letter,
            correct: letter === l,
          }));
          // Rotate so the right answer is not always first.
          const rotated = choices.map((_, k) => choices[(k + i) % choices.length]!);
          return {
            prompt: `Which picture starts with ${upper(l)}?`,
            sortOrder: i + 1,
            options: rotated.map((c, k) => ({
              label: word(c.letter).word,
              mediaKey: word(c.letter).key,
              isCorrect: c.correct,
              sortOrder: k,
            })),
          };
        }),
      },
      {
        type: "MATCHING",
        title: "Match letters to pictures",
        instruction: "Join each letter to its picture",
        config: { pairs: letters.length },
        sortOrder: 3,
        questions: [
          {
            prompt: "Match each letter to its picture",
            sortOrder: 1,
            options: [
              ...letters.map((l, k) => ({
                label: upper(l),
                isCorrect: false,
                matchGroup: l,
                sortOrder: k,
              })),
              ...letters.map((l, k) => ({
                label: word(l).word,
                mediaKey: word(l).key,
                isCorrect: false,
                matchGroup: l,
                sortOrder: letters.length + k,
              })),
            ],
          },
        ],
      },
    ],
  };
}

/** The alphabet category: A to Z in nine short lessons. */
export const ALPHABET: Category = {
  slug: "alphabet",
  title: "Alphabet",
  description: "Learn the letters from A to Z",
  iconKey: "alphabet",
  colorToken: "alphabet",
  sortOrder: 1,
  lessons: GROUPS.map(lesson),
};

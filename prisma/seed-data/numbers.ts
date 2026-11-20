import { COUNTING_OBJECTS, NUMBER_WORDS, type SeedContent } from "@littlesteps/shared";

type Category = SeedContent["categories"][number];
type Lesson = Category["lessons"][number];

const word = (n: number) => NUMBER_WORDS[n - 1]!;
const objectFor = (n: number) => COUNTING_OBJECTS[n % COUNTING_OBJECTS.length]!;

/** Four lessons of five numbers; older age groups meet the bigger numbers. */
const RANGES = [
  { from: 1, to: 5, minAgeGroup: "AGE_2" },
  { from: 6, to: 10, minAgeGroup: "AGE_3" },
  { from: 11, to: 15, minAgeGroup: "AGE_4" },
  { from: 16, to: 20, minAgeGroup: "AGE_5" },
] as const;

/**
 * Right answer plus two near misses, kept between 1 and `max` and never repeated. The number
 * shown in the picture is the correct option's label (the renderer draws that many objects).
 */
function countChoices(n: number, max: number): number[] {
  const near = [n - 1, n + 1, n - 2, n + 2].filter((v) => v >= 1 && v <= max && v !== n);
  const wrong = near.slice(0, 2);
  const choices = [n, ...wrong].sort((a, b) => a - b);
  // Rotate so the right answer is not always in the same place.
  const shift = n % choices.length;
  return choices.map((_, i) => choices[(i + shift) % choices.length]!);
}

function lesson({ from, to, minAgeGroup }: (typeof RANGES)[number], index: number): Lesson {
  const numbers = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const range = `${from} to ${to}`;
  return {
    slug: `${from}-to-${to}`,
    title: `Numbers ${range}`,
    minAgeGroup,
    sortOrder: index + 1,
    activities: [
      {
        type: "FLASHCARD",
        title: `Meet the numbers ${range}`,
        instruction: "Tap a card to hear the number",
        config: { autoSpeak: false },
        sortOrder: 1,
        // The picture key names the thing the card shows that many of (the card draws n of them).
        questions: numbers.map((n, i) => ({
          prompt: `${n} is ${word(n)}`,
          mediaKey: objectFor(n).key,
          sortOrder: i + 1,
          options: [],
        })),
      },
      {
        type: "COUNTING",
        title: "Count the things",
        instruction: "Tap each one as you count, then pick the number",
        config: { max: to },
        sortOrder: 2,
        questions: numbers.map((n, i) => {
          const object = objectFor(n);
          return {
            prompt: `How many ${object.plural}?`,
            mediaKey: object.key,
            sortOrder: i + 1,
            options: countChoices(n, to).map((value, k) => ({
              label: String(value),
              isCorrect: value === n,
              sortOrder: k,
            })),
          };
        }),
      },
      {
        type: "MATCHING",
        title: "Match numbers to amounts",
        instruction: "Join each number to the right amount",
        config: { pairs: numbers.length },
        sortOrder: 3,
        questions: [
          {
            prompt: "Match each number to its amount",
            sortOrder: 1,
            options: [
              ...numbers.map((n, k) => ({
                label: String(n),
                isCorrect: false,
                matchGroup: `n${n}`,
                sortOrder: k,
              })),
              ...numbers.map((n, k) => ({
                label: `${word(n)} ${n === 1 ? objectFor(n).singular : objectFor(n).plural}`,
                mediaKey: objectFor(n).key,
                isCorrect: false,
                matchGroup: `n${n}`,
                sortOrder: numbers.length + k,
              })),
            ],
          },
        ],
      },
      {
        type: "MULTIPLE_CHOICE",
        title: "Which number is it?",
        instruction: "Pick the number that goes with the word",
        config: { shuffleOptions: true },
        sortOrder: 4,
        questions: numbers.map((n, i) => ({
          prompt: `Which number is "${word(n)}"?`,
          sortOrder: i + 1,
          options: countChoices(n, to).map((value, k) => ({
            label: String(value),
            isCorrect: value === n,
            sortOrder: k,
          })),
        })),
      },
    ],
  };
}

/** The numbers category: 1 to 20 in four short lessons. */
export const NUMBERS: Category = {
  slug: "numbers",
  title: "Numbers",
  description: "Count and learn the numbers from 1 to 20",
  iconKey: "numbers",
  colorToken: "numbers",
  sortOrder: 2,
  lessons: RANGES.map(lesson),
};

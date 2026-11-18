import { ANIMAL_GROUPS, ANIMALS, type SeedContent } from "@littlesteps/shared";

type Category = SeedContent["categories"][number];
type Lesson = Category["lessons"][number];
type Animal = (typeof ANIMALS)[number];

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
/** The animal at `index` and the next two, so each choice has two different neighbours. */
const trio = <T>(items: readonly T[], index: number): T[] =>
  [0, 1, 2].map((k) => items[(index + k) % items.length]!);
/** Rotate so the right answer is not always first. */
const rotate = <T>(items: T[], by: number): T[] =>
  items.map((_, i) => items[(i + by) % items.length]!);

const TITLES = { farm: "Farm animals", pets: "Pets", wild: "Wild animals" } as const;
const AGES = { farm: "AGE_2", pets: "AGE_2", wild: "AGE_3" } as const;

/**
 * Each animal has a picture, its name and its sound written out ("Moo"). The written sound is
 * the visual caption and the words the app speaks: no recorded clips are bundled yet.
 */
function lesson(group: (typeof ANIMAL_GROUPS)[number], index: number): Lesson {
  const animals: readonly Animal[] = ANIMALS.filter((a) => a.group === group);
  return {
    slug: group,
    title: TITLES[group],
    minAgeGroup: AGES[group],
    sortOrder: index + 1,
    activities: [
      {
        type: "FLASHCARD",
        title: `Meet the ${group === "pets" ? "pets" : `${group} animals`}`,
        instruction: "Tap a card to hear the animal",
        config: { autoSpeak: false },
        sortOrder: 1,
        questions: animals.map((a, i) => ({
          prompt: `${cap(a.name)} says "${a.sound}"`,
          mediaKey: a.key,
          sortOrder: i + 1,
          options: [],
        })),
      },
      {
        type: "PICTURE_RECOGNITION",
        title: "Which animal says it?",
        instruction: "Tap the animal that makes the sound",
        config: { shuffleOptions: true },
        sortOrder: 2,
        questions: animals.map((a, i) => ({
          prompt: `Which animal says "${a.sound}"?`,
          sortOrder: i + 1,
          options: rotate(trio(animals, i), i).map((choice, k) => ({
            label: choice.name,
            mediaKey: choice.key,
            isCorrect: choice.name === a.name,
            sortOrder: k,
          })),
        })),
      },
      {
        type: "MATCHING",
        title: "Match animals to sounds",
        instruction: "Join each animal to its sound",
        config: { pairs: animals.length },
        sortOrder: 3,
        questions: [
          {
            prompt: "Match each animal to its sound",
            sortOrder: 1,
            options: [
              ...animals.map((a, k) => ({
                label: a.name,
                mediaKey: a.key,
                isCorrect: false,
                matchGroup: a.name,
                sortOrder: k,
              })),
              ...animals.map((a, k) => ({
                label: a.sound,
                isCorrect: false,
                matchGroup: a.name,
                sortOrder: animals.length + k,
              })),
            ],
          },
        ],
      },
      {
        type: "MEMORY",
        title: "Find the pairs",
        instruction: "Turn two cards. Can you find the same animal?",
        config: { pairs: animals.length },
        sortOrder: 4,
        questions: [
          {
            prompt: "Find the matching animals",
            sortOrder: 1,
            // Two cards for each animal; the renderer shuffles them.
            options: animals.flatMap((a, k) =>
              [0, 1].map((copy) => ({
                label: a.name,
                mediaKey: a.key,
                isCorrect: false,
                matchGroup: a.name,
                sortOrder: k * 2 + copy,
              })),
            ),
          },
        ],
      },
    ],
  };
}

/** The animals category: farm, pets and wild animals with their sounds. */
export const ANIMAL_CATEGORY: Category = {
  slug: "animals",
  title: "Animals and sounds",
  description: "Meet animals and hear what they say",
  iconKey: "animals",
  colorToken: "animals",
  sortOrder: 4,
  lessons: ANIMAL_GROUPS.map(lesson),
};

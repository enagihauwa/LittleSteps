import { COLOURS, type SeedContent, SHAPES, SORT_ITEMS } from "@littlesteps/shared";

type Category = SeedContent["categories"][number];
type Lesson = Category["lessons"][number];
type Colour = (typeof COLOURS)[number];
type Shape = (typeof SHAPES)[number];

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
/** The item at `index` and the next two, so each choice has two different neighbours. */
const trio = <T>(items: readonly T[], index: number): T[] =>
  [0, 1, 2].map((k) => items[(index + k) % items.length]!);
/** Rotate so the right answer is not always first. */
const rotate = <T>(items: T[], by: number): T[] =>
  items.map((_, i) => items[(i + by) % items.length]!);

/** "a banana", "an apple", "blueberries": the object's name with its article. */
const withArticle = (word: string) =>
  word.endsWith("s") ? word : `${/^[aeiou]/.test(word) ? "an" : "a"} ${word}`;
/** "a banana is" / "an apple is" / "blueberries are". */
const verbAndThing = (word: string) => `${word.endsWith("s") ? "are" : "is"} ${withArticle(word)}`;
const isOrAre = (word: string) => `${withArticle(word)} ${word.endsWith("s") ? "are" : "is"}`;

/** Every colour question names the colour in words as well as showing it (never colour alone). */
function colourLesson(
  colours: readonly Colour[],
  sortOrder: number,
  slug: string,
  title: string,
): Lesson {
  const names = colours.map((c) => c.name).join(", ");
  return {
    slug,
    title,
    minAgeGroup: "AGE_2",
    sortOrder,
    activities: [
      {
        type: "FLASHCARD",
        title: `Meet the colours: ${names}`,
        instruction: "Tap a card to hear the colour",
        config: { autoSpeak: false },
        sortOrder: 1,
        questions: colours.map((c, i) => ({
          prompt: `${cap(c.name)}: ${isOrAre(c.object.word)} ${c.name}`,
          mediaKey: c.key,
          sortOrder: i + 1,
          options: [],
        })),
      },
      {
        type: "PICTURE_RECOGNITION",
        title: "Find the colour",
        instruction: "Tap the colour you hear",
        config: { shuffleOptions: true },
        sortOrder: 2,
        questions: colours.map((c, i) => ({
          prompt: `Which one is ${c.name}?`,
          sortOrder: i + 1,
          options: rotate(trio(colours, i), i).map((choice, k) => ({
            label: choice.name,
            mediaKey: choice.key,
            isCorrect: choice.name === c.name,
            sortOrder: k,
          })),
        })),
      },
      {
        type: "MATCHING",
        title: "Match colours to things",
        instruction: "Join each colour to something that colour",
        config: { pairs: colours.length },
        sortOrder: 3,
        questions: [
          {
            prompt: "Match each colour to something that colour",
            sortOrder: 1,
            options: [
              ...colours.map((c, k) => ({
                label: c.name,
                mediaKey: c.key,
                isCorrect: false,
                matchGroup: c.name,
                sortOrder: k,
              })),
              ...colours.map((c, k) => ({
                label: c.object.word,
                mediaKey: c.object.key,
                isCorrect: false,
                matchGroup: c.name,
                sortOrder: colours.length + k,
              })),
            ],
          },
        ],
      },
      {
        type: "MULTIPLE_CHOICE",
        title: "What colour is it?",
        instruction: "Pick the colour of the thing",
        config: { shuffleOptions: true },
        sortOrder: 4,
        questions: colours.map((c, i) => ({
          prompt: `What colour ${verbAndThing(c.object.word)}?`,
          mediaKey: c.object.key,
          sortOrder: i + 1,
          options: rotate(trio(colours, i), i + 1).map((choice, k) => ({
            label: choice.name,
            mediaKey: choice.key,
            isCorrect: choice.name === c.name,
            sortOrder: k,
          })),
        })),
      },
    ],
  };
}

function shapeLesson(): Lesson {
  const shapes: readonly Shape[] = SHAPES;
  return {
    slug: "basic-shapes",
    title: "Basic shapes",
    minAgeGroup: "AGE_2",
    sortOrder: 3,
    activities: [
      {
        type: "FLASHCARD",
        title: "Meet the shapes",
        instruction: "Tap a card to hear the shape",
        config: { autoSpeak: false },
        sortOrder: 1,
        questions: shapes.map((s, i) => ({
          prompt: `This is a ${s.name}`,
          mediaKey: s.key,
          sortOrder: i + 1,
          options: [],
        })),
      },
      {
        type: "PICTURE_RECOGNITION",
        title: "Find the shape",
        instruction: "Tap the shape you hear",
        config: { shuffleOptions: true },
        sortOrder: 2,
        questions: shapes.map((s, i) => ({
          prompt: `Which one is the ${s.name}?`,
          sortOrder: i + 1,
          options: rotate(trio(shapes, i), i).map((choice, k) => ({
            label: choice.name,
            mediaKey: choice.key,
            isCorrect: choice.name === s.name,
            sortOrder: k,
          })),
        })),
      },
      {
        type: "MATCHING",
        title: "Match shapes to their names",
        instruction: "Join each shape to its name",
        config: { pairs: shapes.length },
        sortOrder: 3,
        questions: [
          {
            prompt: "Match each shape to its name",
            sortOrder: 1,
            options: [
              ...shapes.map((s, k) => ({
                label: `a ${s.name} shape`,
                mediaKey: s.key,
                isCorrect: false,
                matchGroup: s.name,
                sortOrder: k,
              })),
              ...shapes.map((s, k) => ({
                label: s.name,
                isCorrect: false,
                matchGroup: s.name,
                sortOrder: shapes.length + k,
              })),
            ],
          },
        ],
      },
    ],
  };
}

type SortKey = keyof typeof SORT_ITEMS;

/** Sort things into bins: every thing is named in words, and the bins have names. */
function sortActivity(title: string, instruction: string, bins: SortKey[], sortOrder: number) {
  return {
    type: "SORTING" as const,
    title,
    instruction,
    config: { bins: bins.map((b) => ({ key: b, label: cap(b) })) },
    sortOrder,
    questions: [
      {
        prompt: instruction,
        sortOrder: 1,
        options: bins
          .flatMap((bin) => SORT_ITEMS[bin].map((item) => ({ bin, item })))
          // Alphabetical, so the things of one box are not already next to each other.
          .sort((a, b) => a.item.word.localeCompare(b.item.word))
          .map(({ bin, item }, k) => ({
            label: item.word,
            mediaKey: item.key,
            isCorrect: false,
            matchGroup: bin,
            sortOrder: k,
          })),
      },
    ],
  };
}

const sortingLesson: Lesson = {
  slug: "sorting",
  title: "Sorting colours and shapes",
  minAgeGroup: "AGE_3",
  sortOrder: 4,
  activities: [
    {
      type: "FLASHCARD" as const,
      title: "Meet the things to sort",
      instruction: "Tap a card to hear what it is and its colour",
      config: { autoSpeak: false },
      sortOrder: 1,
      questions: (["red", "blue", "yellow"] as const)
        .flatMap((colour) =>
          SORT_ITEMS[colour].map((item) => ({
            prompt: `${cap(isOrAre(item.word))} ${colour}`,
            mediaKey: item.key,
            options: [],
          })),
        )
        .map((q, i) => ({ ...q, sortOrder: i + 1 })),
    },
    sortActivity(
      "Sort by colour",
      "Put each thing in its colour box",
      ["red", "blue", "yellow"],
      2,
    ),
    sortActivity(
      "Sort by shape",
      "Put each thing in its shape box",
      ["circle", "square", "triangle"],
      3,
    ),
  ],
};

/** The colours and shapes category: six colours, six shapes, and sorting. */
export const COLOURS_SHAPES: Category = {
  slug: "colours-shapes",
  title: "Colours and shapes",
  description: "Learn colours and shapes, and sort them",
  iconKey: "colours-shapes",
  colorToken: "colours-shapes",
  sortOrder: 3,
  lessons: [
    colourLesson(COLOURS.slice(0, 3), 1, "primary-colours", "Primary colours"),
    colourLesson(COLOURS.slice(3), 2, "more-colours", "More colours"),
    shapeLesson(),
    sortingLesson,
  ],
};

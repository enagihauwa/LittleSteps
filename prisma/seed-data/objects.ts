import { BODY_PARTS, FRUIT_VEG, HOUSEHOLD, type SeedContent, TRANSPORT } from "@littlesteps/shared";

type Category = SeedContent["categories"][number];
type Lesson = Category["lessons"][number];
type Activity = Lesson["activities"][number];
interface Item {
  name: string;
  key: string;
}

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
/** The item at `index` and the next two, so each choice has two different neighbours. */
const trio = <T>(items: readonly T[], index: number): T[] =>
  [0, 1, 2].map((k) => items[(index + k) % items.length]!);
/** Rotate so the right answer is not always first. */
const rotate = <T>(items: T[], by: number): T[] =>
  items.map((_, i) => items[(i + by) % items.length]!);
const article = (name: string) => `${/^[aeiou]/.test(name) ? "an" : "a"} ${name}`;

function flashcards<T extends Item>(
  title: string,
  items: readonly T[],
  prompt: (item: T) => string,
): Activity {
  return {
    type: "FLASHCARD",
    title,
    instruction: "Tap a card to hear its name",
    config: { autoSpeak: false },
    sortOrder: 1,
    questions: items.map((item, i) => ({
      prompt: prompt(item),
      mediaKey: item.key,
      sortOrder: i + 1,
      options: [],
    })),
  };
}

function findIt<T extends Item>(
  title: string,
  instruction: string,
  items: readonly T[],
  prompt: (item: T) => string,
  sortOrder: number,
): Activity {
  return {
    type: "PICTURE_RECOGNITION",
    title,
    instruction,
    config: { shuffleOptions: true },
    sortOrder,
    questions: items.map((item, i) => ({
      prompt: prompt(item),
      sortOrder: i + 1,
      options: rotate(trio(items, i), i).map((choice, k) => ({
        label: choice.name,
        mediaKey: choice.key,
        isCorrect: choice.name === item.name,
        sortOrder: k,
      })),
    })),
  };
}

function sorting(
  title: string,
  instruction: string,
  bins: string[],
  items: readonly (Item & { box: string })[],
  sortOrder: number,
): Activity {
  return {
    type: "SORTING",
    title,
    instruction,
    config: { bins: bins.map((b) => ({ key: b, label: cap(b) })) },
    sortOrder,
    questions: [
      {
        prompt: instruction,
        sortOrder: 1,
        // Alphabetical, so things of one box are not already next to each other.
        options: [...items]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((item, k) => ({
            label: item.name,
            mediaKey: item.key,
            isCorrect: false,
            matchGroup: item.box,
            sortOrder: k,
          })),
      },
    ],
  };
}

function nameMatching(items: readonly Item[], sortOrder: number): Activity {
  const pairs = items.slice(0, 4);
  return {
    type: "MATCHING",
    title: "Match pictures to names",
    instruction: "Join each picture to its name",
    config: { pairs: pairs.length },
    sortOrder,
    questions: [
      {
        prompt: "Match each picture to its name",
        sortOrder: 1,
        options: [
          ...pairs.map((item, k) => ({
            label: `picture of ${article(item.name)}`,
            mediaKey: item.key,
            isCorrect: false,
            matchGroup: item.name,
            sortOrder: k,
          })),
          ...pairs.map((item, k) => ({
            label: item.name,
            isCorrect: false,
            matchGroup: item.name,
            sortOrder: pairs.length + k,
          })),
        ],
      },
    ],
  };
}

/** A picture cut into `pieces` pieces to put back together (the picture is the question's media). */
function puzzle(item: Item, pieces: 2 | 4 | 6, sortOrder: number): Activity {
  return {
    type: "PUZZLE",
    title: `Puzzle: the ${item.name}`,
    instruction: "Put the pieces back together",
    config: { pieces },
    sortOrder,
    questions: [
      {
        prompt: `Put the ${item.name} back together`,
        mediaKey: item.key,
        sortOrder: 1,
        options: [],
      },
    ],
  };
}

const fruitVegLesson: Lesson = {
  slug: "fruits-vegetables",
  title: "Fruits and vegetables",
  minAgeGroup: "AGE_2",
  sortOrder: 1,
  activities: [
    flashcards("Meet fruits and vegetables", FRUIT_VEG, (i) =>
      i.name.endsWith("s") ? `These are ${i.name}` : `This is ${article(i.name)}`,
    ),
    findIt(
      "Find the food",
      "Tap the one you hear",
      FRUIT_VEG,
      (i) => `Which one is ${i.name.endsWith("s") ? "" : "the "}${i.name}?`,
      2,
    ),
    sorting(
      "Fruit or vegetable?",
      "Put each one in the right basket",
      ["fruit", "vegetable"],
      FRUIT_VEG.map((f) => ({ name: f.name, key: f.key, box: f.kind })),
      3,
    ),
    puzzle(FRUIT_VEG[0]!, 2, 4),
  ],
};

const householdLesson: Lesson = {
  slug: "around-the-house",
  title: "Around the house",
  minAgeGroup: "AGE_2",
  sortOrder: 2,
  activities: [
    flashcards("Meet things at home", HOUSEHOLD, (i) => `This is ${article(i.name)}`),
    findIt(
      "Find the thing",
      "Tap the one you hear",
      HOUSEHOLD,
      (i) => `Which one is the ${i.name}?`,
      2,
    ),
    nameMatching(HOUSEHOLD, 3),
    puzzle(HOUSEHOLD[6]!, 4, 4),
  ],
};

const bodyLesson: Lesson = {
  slug: "my-body",
  title: "My body",
  minAgeGroup: "AGE_2",
  sortOrder: 3,
  activities: [
    flashcards("Meet your body", BODY_PARTS, (i) =>
      i.plural ? `These are your ${i.name}` : `This is your ${i.name}`,
    ),
    // Pointing: the child touches the picture, and also their own body.
    findIt(
      "Touch your body",
      "Touch the picture, then touch your own body",
      BODY_PARTS,
      (i) => `Where ${i.plural ? "are" : "is"} your ${i.name}?`,
      2,
    ),
    nameMatching(BODY_PARTS, 3),
  ],
};

const transportLesson: Lesson = {
  slug: "getting-around",
  title: "Getting around",
  minAgeGroup: "AGE_3",
  sortOrder: 4,
  activities: [
    flashcards("Meet ways to travel", TRANSPORT, (i) => `This is ${article(i.name)}`),
    findIt(
      "Find the vehicle",
      "Tap the one you hear",
      TRANSPORT,
      (i) => `Which one is the ${i.name}?`,
      2,
    ),
    sorting(
      "Land, air or water?",
      "Where does each one go?",
      ["land", "air", "water"],
      TRANSPORT.map((t) => ({ name: t.name, key: t.key, box: t.where })),
      3,
    ),
    puzzle(TRANSPORT[4]!, 6, 4),
  ],
};

/** The everyday objects category: food, the home, the body, and travel. */
export const OBJECTS: Category = {
  slug: "objects",
  title: "Everyday objects",
  description: "Learn the names of things around you",
  iconKey: "objects",
  colorToken: "objects",
  sortOrder: 5,
  lessons: [fruitVegLesson, householdLesson, bodyLesson, transportLesson],
};

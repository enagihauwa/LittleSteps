import type { ActivityType, Catalogue, CatalogueItem } from "@littlesteps/shared";

/**
 * A small catalogue for tests and simulations (the real skill keys come with the content
 * tickets): ten letters, eight numbers and six animals, with mixed difficulty and at least two
 * activity types each. Not used by the app.
 */
const TYPES: ActivityType[][] = [
  ["MULTIPLE_CHOICE", "PICTURE_RECOGNITION"],
  ["PICTURE_RECOGNITION", "MATCHING"],
  ["MULTIPLE_CHOICE", "MATCHING", "PICTURE_RECOGNITION"],
];

function items(
  category: string,
  count: number,
  minAgeGroup: CatalogueItem["minAgeGroup"],
): CatalogueItem[] {
  return Array.from({ length: count }, (_, i) => ({
    skillKey: `${category}.${i + 1}`,
    category,
    minAgeGroup,
    difficulty: ((i % 3) + 1) as 1 | 2 | 3,
    activityTypes: TYPES[i % TYPES.length] as ActivityType[],
  }));
}

export function testCatalogue(): Catalogue {
  return [
    ...items("letters", 10, "AGE_2"),
    ...items("numbers", 8, "AGE_2"),
    ...items("animals", 6, "AGE_3"),
  ];
}

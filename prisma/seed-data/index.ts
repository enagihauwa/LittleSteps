import type { SeedContent } from "@littlesteps/shared";

import { ALPHABET } from "./alphabet";
import { ANIMAL_CATEGORY } from "./animals";
import { COLOURS_SHAPES } from "./colours-shapes";
import { NUMBERS } from "./numbers";
import { OBJECTS } from "./objects";

/**
 * The learning content that is put into the database (docs/CONTENT_GUIDE.md). Each content
 * ticket (alphabet, numbers, ...) adds its category here. The shared package's tests validate
 * this file against the schemas and the asset manifest, so malformed content cannot be merged.
 */
export const SEED_CONTENT: SeedContent = {
  categories: [ALPHABET, NUMBERS, COLOURS_SHAPES, ANIMAL_CATEGORY, OBJECTS],
};

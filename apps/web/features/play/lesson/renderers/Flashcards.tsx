"use client";

import type { ActivityRenderer } from "../contract";
import { ALPHABET_VARIANT } from "./AlphabetCard";
import { ANIMAL_VARIANT } from "./AnimalCard";
import { COLOUR_VARIANT, SHAPE_VARIANT } from "./ColourShapeCard";
import { type CardVariants, FlashcardRenderer } from "./FlashcardRenderer";
import { NUMBER_VARIANT } from "./NumberCard";
import { OBJECT_VARIANT } from "./ObjectCard";

/**
 * The category card designs the app has, keyed by picture-key prefix. A card whose category is
 * not here is plain.
 */
export const CARD_VARIANTS: CardVariants = {
  alphabet: ALPHABET_VARIANT,
  numbers: NUMBER_VARIANT,
  colours: COLOUR_VARIANT,
  shapes: SHAPE_VARIANT,
  animals: ANIMAL_VARIANT,
  objects: OBJECT_VARIANT,
  body: OBJECT_VARIANT,
  transport: OBJECT_VARIANT,
};

/** The flashcard renderer with the app's category card designs. This is what the player uses. */
export const Flashcards: ActivityRenderer = (props) => (
  <FlashcardRenderer {...props} cardVariants={CARD_VARIANTS} />
);

import type { CompleteRendererRegistry } from "./contract";
import { ChoiceRenderer } from "./renderers/ChoiceRenderer";
import { CountingRenderer } from "./renderers/CountingRenderer";
import { Flashcards } from "./renderers/Flashcards";
import { MatchingRenderer } from "./renderers/MatchingRenderer";
import { MemoryRenderer } from "./renderers/MemoryRenderer";
import { PuzzleRenderer } from "./renderers/PuzzleRenderer";
import { SortingRenderer } from "./renderers/SortingRenderer";

/**
 * The renderer for every activity type. The type is complete on purpose: adding an activity
 * type to `ACTIVITY_TYPES` without a renderer here does not compile.
 */
export const RENDERERS: CompleteRendererRegistry = {
  FLASHCARD: Flashcards,
  COUNTING: CountingRenderer,
  MULTIPLE_CHOICE: ChoiceRenderer,
  PICTURE_RECOGNITION: ChoiceRenderer,
  MATCHING: MatchingRenderer,
  MEMORY: MemoryRenderer,
  PUZZLE: PuzzleRenderer,
  SORTING: SortingRenderer,
};

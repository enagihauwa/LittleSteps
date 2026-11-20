import type { RendererRegistry } from "./contract";
import { ChoiceRenderer } from "./renderers/ChoiceRenderer";
import { CountingRenderer } from "./renderers/CountingRenderer";
import { Flashcards } from "./renderers/Flashcards";
import { MatchingRenderer } from "./renderers/MatchingRenderer";
import { MemoryRenderer } from "./renderers/MemoryRenderer";
import { PuzzleRenderer } from "./renderers/PuzzleRenderer";
import { SortingRenderer } from "./renderers/SortingRenderer";

/**
 * The renderers the app has today. Each activity ticket adds its own line here (picture
 * recognition, matching, ...). Until a type has a renderer the player shows a friendly
 * "coming soon" and lets the child carry on: this must be complete before release (tracked:
 * every ActivityType in the seeded content needs an entry).
 */
export const RENDERERS: RendererRegistry = {
  FLASHCARD: Flashcards,
  COUNTING: CountingRenderer,
  MULTIPLE_CHOICE: ChoiceRenderer,
  PICTURE_RECOGNITION: ChoiceRenderer,
  MATCHING: MatchingRenderer,
  MEMORY: MemoryRenderer,
  PUZZLE: PuzzleRenderer,
  SORTING: SortingRenderer,
};

import type { ActivityType } from "@littlesteps/shared";
import { lazy } from "react";

import type { ActivityRenderer, CompleteRendererRegistry } from "./contract";
import { Flashcards } from "./renderers/Flashcards";

/**
 * Each game's code is fetched only when a lesson needs it (TKT-079): a flashcard lesson does not
 * download the drag-and-drop games. Flashcards are the exception: every lesson opens with them and
 * the server draws them into the page, so their code must be there when the app starts, or the card
 * would vanish and come back (TKT-102). The type is complete on purpose: adding an activity type to
 * `ACTIVITY_TYPES` without a renderer here does not compile.
 */
const loaders: Record<ActivityType, () => Promise<ActivityRenderer>> = {
  FLASHCARD: () => Promise.resolve(Flashcards),
  COUNTING: () => import("./renderers/CountingRenderer").then((m) => m.CountingRenderer),
  MULTIPLE_CHOICE: () => import("./renderers/ChoiceRenderer").then((m) => m.ChoiceRenderer),
  PICTURE_RECOGNITION: () => import("./renderers/ChoiceRenderer").then((m) => m.ChoiceRenderer),
  MATCHING: () => import("./renderers/MatchingRenderer").then((m) => m.MatchingRenderer),
  MEMORY: () => import("./renderers/MemoryRenderer").then((m) => m.MemoryRenderer),
  PUZZLE: () => import("./renderers/PuzzleRenderer").then((m) => m.PuzzleRenderer),
  SORTING: () => import("./renderers/SortingRenderer").then((m) => m.SortingRenderer),
};

const lazyRenderer = (type: ActivityType) =>
  lazy(() => loaders[type]().then((component) => ({ default: component })));

/** The renderer for every activity type. Render inside `<Suspense>`: the code may still be coming. */
export const RENDERERS: CompleteRendererRegistry = {
  FLASHCARD: Flashcards,
  COUNTING: lazyRenderer("COUNTING"),
  MULTIPLE_CHOICE: lazyRenderer("MULTIPLE_CHOICE"),
  PICTURE_RECOGNITION: lazyRenderer("PICTURE_RECOGNITION"),
  MATCHING: lazyRenderer("MATCHING"),
  MEMORY: lazyRenderer("MEMORY"),
  PUZZLE: lazyRenderer("PUZZLE"),
  SORTING: lazyRenderer("SORTING"),
};

/** Starts fetching a game's code early, alongside its activity. A failure shows on rendering. */
export function preloadRenderer(type: ActivityType): void {
  void loaders[type]?.().catch(() => undefined);
}

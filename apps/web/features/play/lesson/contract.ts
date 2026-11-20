import type { ActivityType } from "@littlesteps/shared";
import type { ComponentType } from "react";

/**
 * THE ACTIVITY RENDERER CONTRACT (docs/ACTIVITY_RENDERERS.md).
 *
 * The lesson player loads one activity at a time and hands it to the renderer registered for its
 * `type`. Every game and quiz in the app (flashcards, matching, memory, ...) is a renderer that
 * follows this contract, so the player never needs to know how any game works.
 */

export interface ActivityOption {
  id: string;
  label: string | null;
  mediaKey: string | null;
  audioKey: string | null;
  /** Sent so a game can answer instantly (ADR-007); the server still works out the stars. */
  isCorrect: boolean;
  matchGroup: string | null;
}

export interface ActivityQuestion {
  id: string;
  prompt: string | null;
  audioKey: string | null;
  mediaKey: string | null;
  options: ActivityOption[];
}

/** A full activity as the API serves it (GET /activities/:id). */
export interface ActivityData {
  id: string;
  lessonId: string;
  type: ActivityType;
  title: string;
  instruction: string | null;
  audioKey: string | null;
  /** Settings for this type, already checked by the API with defaults filled in. */
  config: Record<string, unknown>;
  questions: ActivityQuestion[];
}

/** What a renderer tells the player when the child has finished the activity. */
export interface ActivityResult {
  /** How many wrong tries the child made in all (0 for a perfect run). */
  misses: number;
}

export interface ActivityRendererProps {
  activity: ActivityData;
  /** Call once, when the child has finished the activity. The player then moves on. */
  onComplete: (result: ActivityResult) => void;
  /** Call each time the child is given a hint, so the player can count them. */
  onHint: () => void;
}

/** A renderer is a React component that takes the props above. */
export type ActivityRenderer = ComponentType<ActivityRendererProps>;

/**
 * Which renderer plays each activity type. The app's own registry (`RENDERERS`) has an entry for
 * every type, which TypeScript enforces; the player also accepts a partial one (tests), and
 * quietly skips a type it has no renderer for.
 */
export type RendererRegistry = Partial<Record<ActivityType, ActivityRenderer>>;

/** A registry with every activity type, so a missing renderer is a compile error. */
export type CompleteRendererRegistry = Record<ActivityType, ActivityRenderer>;

/** What the player remembers about each activity of a finished lesson. */
export interface PlayedActivity {
  activityId: string;
  type: ActivityType;
  /** True when no renderer exists for the type, so the player moved on without showing it. */
  skipped: boolean;
  misses: number;
  hints: number;
}

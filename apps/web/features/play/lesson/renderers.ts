import type { RendererRegistry } from "./contract";

/**
 * The renderers the app has today. Each activity ticket adds its own line here (flashcards,
 * picture recognition, matching, ...). Until a type has a renderer the player shows a friendly
 * "coming soon" and lets the child carry on: this must be empty or complete before release
 * (tracked: every ActivityType in the seeded content needs an entry).
 */
export const RENDERERS: RendererRegistry = {};

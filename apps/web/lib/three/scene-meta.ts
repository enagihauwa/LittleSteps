/**
 * The 3D scenes, described without importing Three.js: this is all the page needs to show a
 * label and the 2D fallback while (or instead of) loading 3D. The scene builders live in
 * `scenes.ts`, which is imported lazily together with Three.js.
 */
export interface SceneMeta {
  /** Plain words for what the scene shows (its text equivalent). */
  description: string;
  /** Shown while loading and wherever 3D cannot run. */
  fallback: string;
}

export const SCENE_META = {
  star: {
    description: "A golden collectible star that turns slowly.",
    fallback: "⭐",
  },
  shapes: {
    description: "A sphere, a cube and a cone that you can turn to look at from every side.",
    fallback: "🔷",
  },
  burst: {
    description: "A soft burst of small coloured stars floating around.",
    fallback: "✨",
  },
} as const satisfies Record<string, SceneMeta>;

export type SceneKey = keyof typeof SCENE_META;

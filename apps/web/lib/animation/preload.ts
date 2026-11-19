import { loadAnimationData } from "./data";
import { ANIMATION_MANIFEST, type AnimationKey } from "./manifest";

/**
 * Warms the animation player and files ahead of time, so a celebration that starts on a tap is
 * not waiting for them. Call it from a screen that is about to need the animations (for example
 * when an activity opens), and only at the full motion level: calm and off do not need the
 * player. It loads the same lazy chunk and files the animations use and keeps them in memory, so
 * nothing is fetched twice, and it ignores any failure: the animation then loads when asked.
 */
export function preloadAnimations(keys: readonly AnimationKey[]): void {
  if (typeof window === "undefined") return;
  void import("lottie-web/build/player/lottie_light").catch(() => undefined);
  for (const key of keys) {
    void loadAnimationData(ANIMATION_MANIFEST[key].src).catch(() => undefined);
  }
}

/**
 * Loads an animation file once and remembers it, so the same file is not fetched again for the
 * next animation or after a preload. A failed load is not remembered (the next ask tries again).
 * Every caller gets its own copy, because the player may change the data it is given.
 */
const loaded = new Map<string, Promise<unknown>>();

export function loadAnimationData(src: string): Promise<unknown> {
  let pending = loaded.get(src);
  if (!pending) {
    pending = fetch(src).then((response) => {
      if (!response.ok) throw new Error("animation file missing");
      return response.json() as Promise<unknown>;
    });
    loaded.set(src, pending);
    pending.catch(() => loaded.delete(src));
  }
  return pending.then((data) => structuredClone(data));
}

/** For tests: forget everything that was loaded. */
export function forgetAnimationData(): void {
  loaded.clear();
}

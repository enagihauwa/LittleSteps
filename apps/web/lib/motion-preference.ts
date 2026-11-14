/**
 * Where "should we reduce motion?" comes from:
 *   1. the operating system / browser setting (prefers-reduced-motion), and
 *   2. an in-app "calm mode" a parent can switch on (stored on this device only).
 * Motion is reduced if EITHER is on. This module is framework-free; React reads it through
 * useSyncExternalStore in hooks/useMotionPreference.ts.
 */

export const CALM_MODE_KEY = "ls.calmMode";
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const listeners = new Set<() => void>();

/** Used when localStorage is unavailable (private window, blocked site data, SSR). */
let memoryCalmMode = false;

function notify(): void {
  for (const listener of listeners) listener();
}

/** Browser storage can throw (blocked cookies, private mode, quota), so never trust it. */
export function getCalmMode(): boolean {
  try {
    const stored = window.localStorage.getItem(CALM_MODE_KEY);
    if (stored !== null) return stored === "true";
  } catch {
    // fall through to the in-memory value
  }
  return memoryCalmMode;
}

export function setCalmMode(value: boolean): void {
  memoryCalmMode = value;
  try {
    window.localStorage.setItem(CALM_MODE_KEY, String(value));
  } catch {
    // The choice still applies for this page view; it just will not persist.
  }
  notify();
}

/** Subscribes to calm-mode changes from this tab and (via the storage event) other tabs. */
export function subscribeCalmMode(callback: () => void): () => void {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === CALM_MODE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function getSystemReducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

export function subscribeSystemReducedMotion(callback: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => undefined;
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

/** Test helper: forget the in-memory fallback so tests cannot leak state into each other. */
export function resetCalmModeMemory(): void {
  memoryCalmMode = false;
}

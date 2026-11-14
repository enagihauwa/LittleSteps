import { vi } from "vitest";

/**
 * jsdom has no window.matchMedia. This installs a controllable fake that supports only the
 * "prefers-reduced-motion" query, including change events, so tests can flip the system setting.
 */
export function mockMatchMedia(initialReduced = false) {
  let reduced = initialReduced;
  const listeners = new Set<() => void>();

  const matchMedia = (query: string) => ({
    media: query,
    get matches() {
      return query.includes("prefers-reduced-motion") ? reduced : false;
    },
    onchange: null,
    addEventListener: (_type: string, callback: () => void) => listeners.add(callback),
    removeEventListener: (_type: string, callback: () => void) => listeners.delete(callback),
    addListener: (callback: () => void) => listeners.add(callback),
    removeListener: (callback: () => void) => listeners.delete(callback),
    dispatchEvent: () => false,
  });

  vi.stubGlobal("matchMedia", matchMedia);
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: matchMedia,
  });

  return {
    /** Flips the system "reduce motion" setting and notifies subscribers, like a real browser. */
    setReduced(value: boolean) {
      reduced = value;
      for (const listener of [...listeners]) listener();
    },
    listenerCount: () => listeners.size,
  };
}

import { act, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CALM_MODE_KEY, resetCalmModeMemory } from "@/lib/motion-preference";
import { mockMatchMedia } from "@/test-utils/match-media";

import { useMotionPreference } from "./useMotionPreference";

describe("useMotionPreference", () => {
  let media: ReturnType<typeof mockMatchMedia>;

  beforeEach(() => {
    media = mockMatchMedia(false);
  });

  afterEach(() => {
    window.localStorage.clear();
    resetCalmModeMemory();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("defaults to full motion", () => {
    const { result } = renderHook(() => useMotionPreference());
    expect(result.current).toMatchObject({ reduced: false, systemReduced: false, calmMode: false });
  });

  it("reduces motion when the device setting asks for it", () => {
    media.setReduced(true);
    const { result } = renderHook(() => useMotionPreference());
    expect(result.current).toMatchObject({ reduced: true, systemReduced: true, calmMode: false });
  });

  it("follows the device setting live", () => {
    const { result } = renderHook(() => useMotionPreference());
    act(() => media.setReduced(true));
    expect(result.current.reduced).toBe(true);
    act(() => media.setReduced(false));
    expect(result.current.reduced).toBe(false);
  });

  it("reduces motion when calm mode is switched on, and remembers it on this device", () => {
    const { result } = renderHook(() => useMotionPreference());
    act(() => result.current.setCalmMode(true));
    expect(result.current).toMatchObject({ reduced: true, systemReduced: false, calmMode: true });
    expect(window.localStorage.getItem(CALM_MODE_KEY)).toBe("true");

    // A brand-new mount (like a page reload) sees the stored choice.
    const reloaded = renderHook(() => useMotionPreference());
    expect(reloaded.result.current.calmMode).toBe(true);

    act(() => result.current.setCalmMode(false));
    expect(result.current.reduced).toBe(false);
    expect(window.localStorage.getItem(CALM_MODE_KEY)).toBe("false");
  });

  it("applies a previously stored calm mode on first render", () => {
    window.localStorage.setItem(CALM_MODE_KEY, "true");
    const { result } = renderHook(() => useMotionPreference());
    expect(result.current.calmMode).toBe(true);
    expect(result.current.reduced).toBe(true);
  });

  it("reduces motion if EITHER source is on", () => {
    media.setReduced(true);
    const { result } = renderHook(() => useMotionPreference());
    expect(result.current.reduced).toBe(true); // system only
    act(() => result.current.setCalmMode(true));
    expect(result.current.reduced).toBe(true); // both
    act(() => media.setReduced(false));
    expect(result.current.reduced).toBe(true); // calm only
    act(() => result.current.setCalmMode(false));
    expect(result.current.reduced).toBe(false); // neither
  });

  it("keeps every component in sync", () => {
    const a = renderHook(() => useMotionPreference());
    const b = renderHook(() => useMotionPreference());
    act(() => a.result.current.setCalmMode(true));
    expect(b.result.current.calmMode).toBe(true);
  });

  it("picks up a change made in another browser tab", () => {
    const { result } = renderHook(() => useMotionPreference());
    window.localStorage.setItem(CALM_MODE_KEY, "true"); // the other tab wrote this
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: CALM_MODE_KEY }));
    });
    expect(result.current.calmMode).toBe(true);
  });

  it("keeps working when browser storage is blocked (private window, blocked site data)", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    const { result } = renderHook(() => useMotionPreference());
    expect(result.current.calmMode).toBe(false);
    expect(() => act(() => result.current.setCalmMode(true))).not.toThrow();
    expect(result.current.calmMode).toBe(true); // applies for this page view
    expect(result.current.reduced).toBe(true);
  });

  it("copes with browsers that have no matchMedia", () => {
    vi.stubGlobal("matchMedia", undefined);
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: undefined,
    });
    const { result } = renderHook(() => useMotionPreference());
    expect(result.current.systemReduced).toBe(false);
  });

  it("stops listening when unmounted (no leaks)", () => {
    const { unmount } = renderHook(() => useMotionPreference());
    expect(media.listenerCount()).toBeGreaterThan(0);
    unmount();
    expect(media.listenerCount()).toBe(0);
  });

  it("renders full motion on the server (the client corrects it after hydration)", () => {
    media.setReduced(true);
    window.localStorage.setItem(CALM_MODE_KEY, "true");
    function Probe() {
      const { reduced } = useMotionPreference();
      return <span>{String(reduced)}</span>;
    }
    expect(renderToString(<Probe />)).toContain("false");
  });
});

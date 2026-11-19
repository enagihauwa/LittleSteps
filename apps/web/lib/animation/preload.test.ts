import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { forgetAnimationData } from "./data";
import { preloadAnimations } from "./preload";

const player = vi.fn();
vi.mock("lottie-web/build/player/lottie_light", () => {
  player();
  return { default: {} };
});

beforeEach(() => {
  forgetAnimationData();
  player.mockClear();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve({ ok: true })),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("preloadAnimations", () => {
  it("loads the player and fetches each animation file", async () => {
    preloadAnimations(["star-burst", "sparkles"]);
    await vi.waitFor(() => expect(player).toHaveBeenCalled());
    expect(fetch).toHaveBeenCalledWith("/animations/star-burst.json");
    expect(fetch).toHaveBeenCalledWith("/animations/sparkles.json");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("ignores a failed fetch (the animation then loads when asked)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("offline"))),
    );
    expect(() => preloadAnimations(["clouds"])).not.toThrow();
    await Promise.resolve();
  });
});

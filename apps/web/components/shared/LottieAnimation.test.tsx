import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { forgetAnimationData } from "@/lib/animation/data";
import { ANIMATION_MANIFEST } from "@/lib/animation/manifest";
import type { MotionLevel } from "@/lib/motion-level";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { LottieAnimation } from "./LottieAnimation";

const item = {
  loop: false as boolean | number,
  play: vi.fn(),
  pause: vi.fn(),
  goToAndStop: vi.fn(),
  goToAndPlay: vi.fn(),
  setSpeed: vi.fn(),
  destroy: vi.fn(),
};
const loadAnimation = vi.fn(() => item);
vi.mock("lottie-web/build/player/lottie_light", () => {
  return { default: { loadAnimation: (...args: unknown[]) => loadAnimation(...(args as [])) } };
});

let level: MotionLevel = "full";
vi.mock("@/hooks/useMotionPreference", () => ({ useMotionPreference: () => ({ level }) }));

const DATA = { v: "5.7.0", layers: [] };
let fetchOk = true;
let observerCallback: (records: { isIntersecting: boolean }[]) => void = () => undefined;

beforeEach(() => {
  forgetAnimationData();
  level = "full";
  fetchOk = true;
  Object.values(item).forEach(
    (value) => typeof value === "function" && "mockClear" in value && value.mockClear(),
  );
  loadAnimation.mockClear();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve({ ok: fetchOk, json: () => Promise.resolve(DATA) })),
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: typeof observerCallback) {
        observerCallback = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
  Object.defineProperty(document, "hidden", { configurable: true, value: false });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ready = () => waitFor(() => expect(loadAnimation).toHaveBeenCalled());

describe("LottieAnimation", () => {
  it("loads the file and plays it at the full motion level, once, without sound or autoplay by the player", async () => {
    render(<LottieAnimation animationKey="star-burst" label="A star bursts" />);
    await ready();
    expect(fetch).toHaveBeenCalledWith("/animations/star-burst.json");
    expect(loadAnimation).toHaveBeenCalledWith(
      expect.objectContaining({
        animationData: DATA,
        loop: false,
        autoplay: false,
        renderer: "svg",
      }),
    );
    await waitFor(() => expect(item.play).toHaveBeenCalled());
    expect(item.loop).toBe(false); // star burst plays once
  });

  it("loops animations that are meant to loop", async () => {
    render(<LottieAnimation animationKey="clouds" />);
    await waitFor(() => expect(item.play).toHaveBeenCalled());
    expect(item.loop).toBe(true);
  });

  it.each<MotionLevel>(["calm", "off"])(
    "shows the still frame and never moves at the %s level",
    async (value) => {
      level = value;
      render(<LottieAnimation animationKey="pip-bob" />);
      await ready();
      await waitFor(() =>
        expect(item.goToAndStop).toHaveBeenCalledWith(
          ANIMATION_MANIFEST["pip-bob"].posterFrame,
          true,
        ),
      );
      expect(item.play).not.toHaveBeenCalled();
    },
  );

  it("has a text alternative when it means something, and is hidden when it is decoration", () => {
    const { rerender } = render(<LottieAnimation animationKey="sparkles" label="Sparkles" />);
    expect(screen.getByRole("img", { name: "Sparkles" })).toBeInTheDocument();
    rerender(<LottieAnimation animationKey="sparkles" />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(document.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it("keeps a static picture while loading and when the file is missing", async () => {
    fetchOk = false;
    render(<LottieAnimation animationKey="star-burst" label="A star" />);
    expect(screen.getByText("⭐")).toBeInTheDocument(); // while loading
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    await act(async () => undefined);
    expect(screen.getByText("⭐")).toBeInTheDocument(); // still there after the failure
    expect(loadAnimation).not.toHaveBeenCalled();
  });

  it("keeps a static picture when the player fails to start", async () => {
    loadAnimation.mockImplementationOnce(() => {
      throw new Error("player failed");
    });
    render(<LottieAnimation animationKey="sparkles" />);
    await act(async () => undefined);
    await act(async () => undefined);
    expect(screen.getByText("✨")).toBeInTheDocument();
    expect(item.play).not.toHaveBeenCalled();
  });

  it("drops the picture once the animation is ready", async () => {
    render(<LottieAnimation animationKey="star-burst" />);
    await ready();
    await waitFor(() => expect(screen.queryByText("⭐")).toBeNull());
  });

  it("pauses when scrolled out of view and plays again when it returns", async () => {
    render(<LottieAnimation animationKey="clouds" />);
    await waitFor(() => expect(item.play).toHaveBeenCalledTimes(1));
    act(() => observerCallback([{ isIntersecting: false }]));
    await waitFor(() => expect(item.pause).toHaveBeenCalled());
    act(() => observerCallback([{ isIntersecting: true }]));
    await waitFor(() => expect(item.play).toHaveBeenCalledTimes(2));
  });

  it("pauses when the tab is hidden", async () => {
    render(<LottieAnimation animationKey="clouds" />);
    await waitFor(() => expect(item.play).toHaveBeenCalled());
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    await waitFor(() => expect(item.pause).toHaveBeenCalled());
  });

  it("a looping animation stops on its still frame after loopSeconds", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<LottieAnimation animationKey="clouds" loopSeconds={5} />);
    await waitFor(() => expect(item.play).toHaveBeenCalled());
    expect(item.goToAndStop).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(5100));
    expect(item.goToAndStop).toHaveBeenCalledWith(ANIMATION_MANIFEST.clouds.posterFrame, true);
  });

  it("an animation that plays once is not cut short by the loop limit", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<LottieAnimation animationKey="star-burst" loopSeconds={1} />);
    await waitFor(() => expect(item.play).toHaveBeenCalled());
    act(() => void vi.advanceTimersByTime(3000));
    expect(item.goToAndStop).not.toHaveBeenCalled();
  });

  it("on tap: waits for a tap, is a named button, then plays", async () => {
    render(<LottieAnimation animationKey="star-burst" trigger="tap" label="Pop the star" />);
    await ready();
    await waitFor(() => expect(item.goToAndStop).toHaveBeenCalled());
    expect(item.play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Pop the star" }));
    expect(item.goToAndPlay).toHaveBeenCalledWith(0, true);
  });

  it("on tap in calm mode: the tap does not make it move", async () => {
    level = "calm";
    render(<LottieAnimation animationKey="star-burst" trigger="tap" label="Pop the star" />);
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Pop the star" }));
    expect(item.goToAndPlay).not.toHaveBeenCalled();
    expect(item.play).not.toHaveBeenCalled();
  });

  it("destroys the player when it goes away", async () => {
    const { unmount } = render(<LottieAnimation animationKey="sparkles" />);
    await ready();
    unmount();
    expect(item.destroy).toHaveBeenCalled();
  });

  it("has no accessibility violations (named, decorative and button forms)", async () => {
    const { container } = render(
      <>
        <LottieAnimation animationKey="sparkles" label="Sparkles" />
        <LottieAnimation animationKey="clouds" />
        <LottieAnimation animationKey="star-burst" trigger="tap" label="Pop the star" />
      </>,
    );
    await expectNoA11yViolations(container);
  });
});

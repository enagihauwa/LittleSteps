import { act, render, screen } from "@testing-library/react";
import { useReducedMotionConfig } from "framer-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useMotionPreference } from "@/hooks/useMotionPreference";
import { resetCalmModeMemory } from "@/lib/motion-preference";
import { mockMatchMedia } from "@/test-utils/match-media";

import { MotionProvider } from "./MotionProvider";

/** Reads what Framer Motion itself believes about reduced motion inside the provider. */
function Probe() {
  const framerReduced = useReducedMotionConfig();
  const { setCalmMode } = useMotionPreference();
  return (
    <>
      <span data-testid="framer">{String(framerReduced)}</span>
      <button type="button" onClick={() => setCalmMode(true)}>
        calm on
      </button>
      <button type="button" onClick={() => setCalmMode(false)}>
        calm off
      </button>
    </>
  );
}

describe("MotionProvider", () => {
  let media: ReturnType<typeof mockMatchMedia>;

  beforeEach(() => {
    media = mockMatchMedia(false);
  });
  afterEach(() => {
    window.localStorage.clear();
    resetCalmModeMemory();
    delete document.documentElement.dataset["motion"];
    vi.unstubAllGlobals();
  });

  it("renders its children", () => {
    render(
      <MotionProvider>
        <p>hello</p>
      </MotionProvider>,
    );
    expect(screen.getByText("hello")).toBeInTheDocument();
  });

  it("marks the page as full-motion by default", () => {
    render(<MotionProvider>x</MotionProvider>);
    expect(document.documentElement.dataset["motion"]).toBe("full");
  });

  it("marks the page as reduced when the device setting is on, and back again", () => {
    render(<MotionProvider>x</MotionProvider>);
    act(() => media.setReduced(true));
    expect(document.documentElement.dataset["motion"]).toBe("reduced");
    act(() => media.setReduced(false));
    expect(document.documentElement.dataset["motion"]).toBe("full");
  });

  it("calm mode reduces motion everywhere: the page marker AND Framer Motion", () => {
    render(
      <MotionProvider>
        <Probe />
      </MotionProvider>,
    );
    expect(screen.getByTestId("framer")).not.toHaveTextContent("true");

    act(() => screen.getByRole("button", { name: "calm on" }).click());
    expect(document.documentElement.dataset["motion"]).toBe("reduced");
    expect(screen.getByTestId("framer")).toHaveTextContent("true");

    act(() => screen.getByRole("button", { name: "calm off" }).click());
    expect(document.documentElement.dataset["motion"]).toBe("full");
    expect(screen.getByTestId("framer")).not.toHaveTextContent("true");
  });
});

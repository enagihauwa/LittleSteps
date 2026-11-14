import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetCalmModeMemory, setCalmMode } from "@/lib/motion-preference";
import { PRESS_CALM, PRESS_FULL } from "@/lib/motion-variants";
import { mockMatchMedia } from "@/test-utils/match-media";

import { BigButton } from "./BigButton";
import { TileCard } from "./TileCard";

/**
 * Framer Motion is replaced by plain elements that RECORD the `whileTap` value each component
 * asks for. That makes the reduced-motion decision directly observable and deterministic
 * (real pointer animation is checked in a real browser, see the TKT-015 completion notes).
 */
const requested = vi.hoisted(() => ({ whileTap: [] as unknown[] }));

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  const React = await import("react");

  type Props = Record<string, unknown> & { whileTap?: unknown; transition?: unknown };
  const strip = ({ whileTap, transition: _transition, ...rest }: Props) => {
    requested.whileTap.push(whileTap);
    return rest;
  };

  const MockButton = React.forwardRef<HTMLButtonElement, Props>(function MockButton(props, ref) {
    return React.createElement("button", { ref, ...strip(props) });
  });
  const create = (Component: React.ElementType) =>
    React.forwardRef<HTMLElement, Props>(function Created(props, ref) {
      return React.createElement(Component, { ref, ...strip(props) });
    });

  return { ...actual, motion: { ...actual.motion, button: MockButton, create } };
});

const lastTap = (): unknown => requested.whileTap.at(-1);

describe("press feedback (BigButton and TileCard)", () => {
  let media: ReturnType<typeof mockMatchMedia>;

  beforeEach(() => {
    requested.whileTap.length = 0;
    media = mockMatchMedia(false);
  });
  afterEach(() => {
    window.localStorage.clear();
    resetCalmModeMemory();
    vi.unstubAllGlobals();
  });

  describe("BigButton", () => {
    it("squashes down when motion is allowed", () => {
      render(<BigButton>Go</BigButton>);
      expect(lastTap()).toEqual(PRESS_FULL);
    });

    it("only dims, with no movement, when the device asks for reduced motion", () => {
      media.setReduced(true);
      render(<BigButton>Go</BigButton>);
      expect(lastTap()).toEqual(PRESS_CALM);
    });

    it("only dims in calm mode", () => {
      setCalmMode(true);
      render(<BigButton>Go</BigButton>);
      expect(lastTap()).toEqual(PRESS_CALM);
    });

    it("switches live when the preference changes", () => {
      render(<BigButton>Go</BigButton>);
      expect(lastTap()).toEqual(PRESS_FULL);
      act(() => media.setReduced(true));
      expect(lastTap()).toEqual(PRESS_CALM);
      act(() => media.setReduced(false));
      expect(lastTap()).toEqual(PRESS_FULL);
    });

    it("gives no press feedback when disabled", () => {
      render(<BigButton disabled>Go</BigButton>);
      expect(lastTap()).toBeUndefined();
    });
  });

  describe("TileCard", () => {
    const tile = <TileCard icon="A" title="Alphabet" onClick={() => undefined} />;

    it("squashes when motion is allowed", () => {
      render(tile);
      expect(lastTap()).toEqual(PRESS_FULL);
    });

    it("only dims under reduced motion or calm mode", () => {
      media.setReduced(true);
      render(tile);
      expect(lastTap()).toEqual(PRESS_CALM);
    });

    it("applies to link tiles as well", () => {
      media.setReduced(true);
      render(<TileCard icon="A" title="Alphabet" href="/play/alphabet" />);
      expect(screen.getByRole("link", { name: "Alphabet" })).toBeInTheDocument();
      expect(lastTap()).toEqual(PRESS_CALM);
    });
  });
});

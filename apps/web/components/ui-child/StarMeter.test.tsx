import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mockMatchMedia } from "@/test-utils/match-media";

import { clampStars, MAX_STARS, StarMeter } from "./StarMeter";

const filled = (container: HTMLElement): number =>
  container.querySelectorAll('svg[data-filled="true"]').length;

describe("StarMeter", () => {
  it.each([0, 1, 2, 3])("is one image with the text alternative '%s of 3 stars'", (value) => {
    render(<StarMeter value={value} />);
    expect(screen.getByRole("img", { name: `${value} of 3 stars` })).toBeInTheDocument();
  });

  it.each([0, 1, 2, 3])("always draws three stars and fills exactly %s of them", (value) => {
    const { container } = render(<StarMeter value={value} />);
    expect(container.querySelectorAll("svg")).toHaveLength(MAX_STARS);
    expect(filled(container)).toBe(value);
  });

  it("hides the individual star shapes from assistive technology", () => {
    const { container } = render(<StarMeter value={2} />);
    for (const star of container.querySelectorAll("svg")) {
      expect(star).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("never depends on colour alone: earned stars are filled AND every star is outlined darkly", () => {
    const { container } = render(<StarMeter value={1} />);
    const [earned, empty] = [...container.querySelectorAll("svg")];
    expect(earned?.getAttribute("class")).toContain("fill-cat-objects");
    expect(empty?.getAttribute("class")).toContain("fill-transparent");
    for (const star of [earned, empty]) expect(star?.getAttribute("class")).toContain("stroke-fg");
  });

  describe("keeps any value a whole number from 0 to 3", () => {
    it.each([
      [-1, 0],
      [0, 0],
      [2.9, 2],
      [3, 3],
      [7, 3],
      [Number.NaN, 0],
      [Number.POSITIVE_INFINITY, 0],
    ])("clampStars(%s) is %s", (input, expected) => {
      expect(clampStars(input)).toBe(expected);
    });

    it("applies the clamp to what is drawn and announced", () => {
      const { container } = render(<StarMeter value={9} />);
      expect(filled(container)).toBe(3);
      expect(screen.getByRole("img")).toHaveAccessibleName("3 of 3 stars");
    });
  });

  it("offers three sizes", () => {
    const { container, rerender } = render(<StarMeter value={1} size="sm" />);
    expect(container.querySelector("svg")?.getAttribute("class")).toContain("size-6");
    rerender(<StarMeter value={1} size="lg" />);
    expect(container.querySelector("svg")?.getAttribute("class")).toContain("size-16");
  });

  describe("animation", () => {
    let media: ReturnType<typeof mockMatchMedia>;
    beforeEach(() => {
      media = mockMatchMedia(false);
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("does not change what is announced", () => {
      render(<StarMeter value={2} animate />);
      expect(screen.getByRole("img", { name: "2 of 3 stars" })).toBeInTheDocument();
    });

    it("still renders with animation under reduced motion (it uses the calm form)", () => {
      media.setReduced(true);
      const { container } = render(<StarMeter value={3} animate />);
      expect(filled(container)).toBe(3);
    });
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Mascot, MASCOT_EXPRESSIONS } from "./Mascot";

const markup = (expression: (typeof MASCOT_EXPRESSIONS)[number]): string =>
  render(<Mascot expression={expression} />).container.innerHTML;

describe("Mascot (Pip)", () => {
  it("defaults to the happy expression", () => {
    const { container } = render(<Mascot />);
    expect(container.querySelector("svg")).toHaveAttribute("data-expression", "happy");
  });

  it("has four distinct expressions, each drawing something different", () => {
    expect([...MASCOT_EXPRESSIONS]).toEqual(["happy", "cheer", "thinking", "sleepy"]);
    const drawings = MASCOT_EXPRESSIONS.map(markup);
    expect(new Set(drawings).size).toBe(MASCOT_EXPRESSIONS.length);
  });

  it.each(MASCOT_EXPRESSIONS)(
    "%s is a complete character (body, face and outline)",
    (expression) => {
      const { container } = render(<Mascot expression={expression} />);
      const svg = container.querySelector("svg");
      expect(svg).toHaveAttribute("viewBox", "0 0 200 200");
      expect(svg?.querySelectorAll("circle, ellipse, path").length).toBeGreaterThan(10);
      expect(svg?.innerHTML).toContain("stroke-ink-900"); // dark outline keeps shapes visible on any page colour
    },
  );

  describe("accessibility", () => {
    it("is decorative by default: hidden from assistive technology, not an image", () => {
      const { container } = render(<Mascot />);
      const svg = container.querySelector("svg");
      expect(svg).toHaveAttribute("aria-hidden", "true");
      expect(svg).not.toHaveAttribute("role");
      expect(screen.queryByRole("img")).not.toBeInTheDocument();
    });

    it("becomes a named image only when given a label", () => {
      render(<Mascot expression="cheer" label="Pip is cheering" />);
      const image = screen.getByRole("img", { name: "Pip is cheering" });
      expect(image).not.toHaveAttribute("aria-hidden");
    });
  });

  it("carries no text of its own (nothing to translate or mis-read)", () => {
    for (const expression of MASCOT_EXPRESSIONS) {
      const { container, unmount } = render(<Mascot expression={expression} />);
      expect(container.querySelectorAll("text, tspan")).toHaveLength(0);
      unmount();
    }
  });

  it("offers three sizes", () => {
    const { container, rerender } = render(<Mascot size="sm" />);
    expect(container.querySelector("svg")?.getAttribute("class")).toContain("size-16");
    rerender(<Mascot size="lg" />);
    expect(container.querySelector("svg")?.getAttribute("class")).toContain("size-48");
  });

  it("uses only the design palette (no raw colour values)", () => {
    const { container } = render(<Mascot expression="cheer" />);
    expect(container.innerHTML).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  });
});

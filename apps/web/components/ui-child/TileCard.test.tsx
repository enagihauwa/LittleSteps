import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CONTRAST_PAIRS } from "@/styles/contrast-pairs";

import { TILE_TONES, TileCard, type TileTone } from "./TileCard";

describe("TileCard", () => {
  describe("as a button (does something on this page)", () => {
    it("is a real button named by its title and reacts to taps", async () => {
      const onClick = vi.fn();
      render(<TileCard icon="Aa" title="Alphabet" onClick={onClick} />);
      const button = screen.getByRole("button", { name: "Alphabet" });
      expect(button).toHaveAttribute("type", "button");
      await userEvent.setup().click(button);
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("is operable with the keyboard", async () => {
      const user = userEvent.setup();
      const onClick = vi.fn();
      render(<TileCard icon="Aa" title="Alphabet" onClick={onClick} />);
      await user.tab();
      expect(screen.getByRole("button")).toHaveFocus();
      await user.keyboard("{Enter}");
      expect(onClick).toHaveBeenCalledTimes(1);
    });
  });

  describe("as a link (goes to another page)", () => {
    it("is a real link to the destination, named by its title", () => {
      render(<TileCard icon="Aa" title="Alphabet" href="/play/alphabet" />);
      const link = screen.getByRole("link", { name: "Alphabet" });
      expect(link).toHaveAttribute("href", "/play/alphabet");
    });

    it("can be reached and activated with the keyboard", async () => {
      const user = userEvent.setup();
      render(<TileCard icon="Aa" title="Alphabet" href="/play/alphabet" />);
      await user.tab();
      expect(screen.getByRole("link", { name: "Alphabet" })).toHaveFocus();
    });
  });

  it("hides the big decorative picture from assistive technology", () => {
    render(<TileCard icon="🐶" title="Animals" onClick={() => undefined} />);
    expect(screen.getByText("🐶")).toHaveAttribute("aria-hidden", "true");
  });

  describe("stars", () => {
    it("shows no stars when none are given", () => {
      render(<TileCard icon="A" title="Alphabet" onClick={() => undefined} />);
      expect(screen.queryByRole("img")).not.toBeInTheDocument();
    });

    it("announces the stars as part of the tile's name", () => {
      render(<TileCard icon="A" title="Alphabet" stars={2} onClick={() => undefined} />);
      expect(screen.getByRole("button", { name: "Alphabet 2 of 3 stars" })).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "2 of 3 stars" })).toBeInTheDocument();
    });

    it("zero earned stars is still shown (an unplayed tile is not an error)", () => {
      render(<TileCard icon="A" title="Alphabet" stars={0} onClick={() => undefined} />);
      expect(screen.getByRole("img", { name: "0 of 3 stars" })).toBeInTheDocument();
    });
  });

  describe("category colours use only declared, contrast-checked role pairs", () => {
    const CATEGORIES = ["alphabet", "numbers", "colours-shapes", "animals", "objects"] as const;

    it.each(CATEGORIES)("%s", (slug) => {
      const classes = TILE_TONES[slug];
      expect(classes).toContain(`bg-cat-${slug}`);
      expect(classes).toContain(`text-on-cat-${slug}`);
      expect(
        CONTRAST_PAIRS.some((p) => p.fg === `--t-on-cat-${slug}` && p.bg === `--t-cat-${slug}`),
      ).toBe(true);
    });

    it("the neutral tone uses the declared text-on-surface pair", () => {
      expect(TILE_TONES.neutral).toBe("bg-surface text-fg");
      expect(CONTRAST_PAIRS.some((p) => p.fg === "--t-fg" && p.bg === "--t-surface")).toBe(true);
    });

    it("every tone is covered", () => {
      expect(Object.keys(TILE_TONES).sort()).toEqual([...CATEGORIES, "neutral"].sort());
    });

    it("applies the chosen tone to the rendered tile", () => {
      const tone: TileTone = "animals";
      render(<TileCard icon="A" title="Animals" tone={tone} onClick={() => undefined} />);
      expect(screen.getByRole("button").className).toContain("bg-cat-animals");
    });
  });

  it("is large (well over 64 px tall) and keeps a 64 px minimum width", () => {
    render(<TileCard icon="A" title="Alphabet" onClick={() => undefined} />);
    const { className } = screen.getByRole("button");
    expect(className).toContain("min-h-40"); // 160 px
    expect(className).toContain("min-w-touch-child"); // 64 px
  });

  it("passes through className", () => {
    render(<TileCard icon="A" title="Alphabet" className="extra" onClick={() => undefined} />);
    expect(screen.getByRole("button").className).toContain("extra");
  });
});

/** Compile-time checks: a tile is either a link or a button, never both or neither. */
export function typeChecks(): void {
  // @ts-expect-error: needs either href or onClick
  void (<TileCard icon="a" title="t" />);
  // @ts-expect-error: cannot be both a link and a button
  void (<TileCard icon="a" title="t" href="/x" onClick={() => undefined} />);
}

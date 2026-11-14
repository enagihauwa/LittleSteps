import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CONTRAST_PAIRS } from "@/styles/contrast-pairs";

import {
  BIG_BUTTON_SIZES,
  BIG_BUTTON_VARIANTS,
  BigButton,
  type BigButtonProps,
  type BigButtonVariant,
} from "./BigButton";

describe("BigButton", () => {
  it("renders a real button named by its label", () => {
    render(<BigButton>Play</BigButton>);
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
  });

  it('is type="button" by default so it never submits a form by accident, and supports submit', () => {
    const { rerender } = render(<BigButton>Go</BigButton>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
    rerender(<BigButton type="submit">Go</BigButton>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "submit");
  });

  it("responds to a tap", async () => {
    const onClick = vi.fn();
    render(<BigButton onClick={onClick}>Go</BigButton>);
    await userEvent.setup().click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is operable with the keyboard (Enter and Space)", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<BigButton onClick={onClick}>Go</BigButton>);
    await user.tab();
    expect(screen.getByRole("button")).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("does nothing when disabled and says so to assistive technology", async () => {
    const onClick = vi.fn();
    render(
      <BigButton disabled onClick={onClick}>
        Go
      </BigButton>,
    );
    const button = screen.getByRole("button");
    expect(button).toBeDisabled();
    await userEvent.setup().click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  describe("icons", () => {
    it("keeps a decorative icon out of the accessible name", () => {
      render(<BigButton icon="★">With icon</BigButton>);
      expect(screen.getByRole("button", { name: "With icon" })).toBeInTheDocument();
      expect(screen.getByText("★")).toHaveAttribute("aria-hidden", "true");
    });

    it("names an icon-only button from its required label and shows no text", () => {
      render(<BigButton icon="▶" label="Next activity" />);
      const button = screen.getByRole("button", { name: "Next activity" });
      expect(button).toHaveAttribute("aria-label", "Next activity");
      expect(button).toHaveTextContent("▶"); // the icon is the only content...
      expect(screen.getByText("▶")).toHaveAttribute("aria-hidden", "true"); // ...and is decorative
    });

    it("makes an icon-only button square, so the target is at least 64 by 64", () => {
      render(<BigButton icon="▶" label="Next" />);
      const { className } = screen.getByRole("button");
      expect(className).toContain("aspect-square");
      expect(className).toContain("min-h-touch-child");
      expect(className).toContain("min-w-touch-child");
    });
  });

  describe("target size (never below 64 px, even outside the child theme)", () => {
    it("uses the fixed 64 px child touch token for the default size", () => {
      render(<BigButton>Go</BigButton>);
      const { className } = screen.getByRole("button");
      expect(className).toContain("min-h-touch-child");
      expect(className).toContain("min-w-touch-child");
      expect(BIG_BUTTON_SIZES.md).toContain("min-h-touch-child");
    });

    it("the large size is bigger still (80 px)", () => {
      render(<BigButton size="lg">Go</BigButton>);
      expect(screen.getByRole("button").className).toContain("min-h-20");
      expect(BIG_BUTTON_SIZES.lg).toContain("min-h-20");
    });
  });

  describe("colour variants use only declared, contrast-checked role pairs", () => {
    const EXPECTED: Record<
      BigButtonVariant,
      { fill: string; label: string; bg: string; fg: string }
    > = {
      primary: { fill: "bg-brand", label: "text-on-brand", bg: "--t-brand", fg: "--t-on-brand" },
      accent: { fill: "bg-accent", label: "text-on-accent", bg: "--t-accent", fg: "--t-on-accent" },
      positive: {
        fill: "bg-positive",
        label: "text-on-positive",
        bg: "--t-positive",
        fg: "--t-on-positive",
      },
      quiet: { fill: "bg-surface", label: "text-fg", bg: "--t-surface", fg: "--t-fg" },
    };

    it.each(Object.keys(EXPECTED) as BigButtonVariant[])("%s", (variant) => {
      const expected = EXPECTED[variant];
      expect(BIG_BUTTON_VARIANTS[variant]).toContain(expected.fill);
      expect(BIG_BUTTON_VARIANTS[variant]).toContain(expected.label);
      expect(
        CONTRAST_PAIRS.some((pair) => pair.fg === expected.fg && pair.bg === expected.bg),
        `${variant}: ${expected.fg} on ${expected.bg} must be a declared contrast pair`,
      ).toBe(true);
    });

    it("every variant is covered by this test", () => {
      expect(Object.keys(BIG_BUTTON_VARIANTS).sort()).toEqual(Object.keys(EXPECTED).sort());
    });

    it("the quiet variant keeps a strong border (it must stand out from the page)", () => {
      expect(BIG_BUTTON_VARIANTS.quiet).toContain("border-border-strong");
    });
  });

  it("passes through className and other attributes", () => {
    render(
      <BigButton className="extra" data-testid="b" aria-describedby="hint">
        Go
      </BigButton>,
    );
    const button = screen.getByTestId("b");
    expect(button.className).toContain("extra");
    expect(button).toHaveAttribute("aria-describedby", "hint");
  });
});

/**
 * Compile-time checks (verified by `pnpm typecheck`): an icon-only button can never be created
 * without an accessible name, and text buttons cannot also claim to be icon-only. These
 * functions are never called; the @ts-expect-error lines fail the build if the types loosen.
 */
export function typeChecks(): void {
  // @ts-expect-error: no text and no label means an unnamed button
  const unnamed: BigButtonProps = { icon: "x" };
  // @ts-expect-error: icon-only buttons need an icon as well as a label
  const noIcon: BigButtonProps = { label: "Next" };
  // @ts-expect-error: icon-only buttons cannot also have text children
  const both: BigButtonProps = { icon: "x", label: "n", children: "T" };
  // These are valid:
  const text: BigButtonProps = { children: "Text" };
  const withIcon: BigButtonProps = { icon: "x", children: "Text" };
  const iconOnly: BigButtonProps = { icon: "x", label: "Next" };
  void [unnamed, noIcon, both, text, withIcon, iconOnly];
}

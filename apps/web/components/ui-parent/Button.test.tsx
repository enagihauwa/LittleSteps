import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CONTRAST_PAIRS } from "@/styles/contrast-pairs";

import { Button, BUTTON_VARIANTS, type ButtonVariant } from "./Button";

describe("Button (parent)", () => {
  it("renders a real button named by its text, type=button by default", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("type", "button");
  });

  it("supports submit and reset types", () => {
    const { rerender } = render(<Button type="submit">Go</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "submit");
    rerender(<Button type="reset">Go</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "reset");
  });

  it("responds to clicks and to Enter and Space", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    await user.click(screen.getByRole("button"));
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it("is at least 44 px tall (the parent touch target)", () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole("button").className).toContain("min-h-touch-parent");
  });

  it("does nothing when disabled", async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Save
      </Button>,
    );
    expect(screen.getByRole("button")).toBeDisabled();
    await userEvent.setup().click(screen.getByRole("button"));
    expect(onClick).not.toHaveBeenCalled();
  });

  describe("loading", () => {
    it("tells assistive technology it is busy, but stays focusable so keyboard focus is not lost", async () => {
      const user = userEvent.setup();
      render(<Button loading>Saving</Button>);
      const button = screen.getByRole("button");
      expect(button).toHaveAttribute("aria-busy", "true");
      expect(button).toHaveAttribute("aria-disabled", "true");
      expect(button).not.toBeDisabled();
      await user.tab();
      expect(button).toHaveFocus();
    });

    it("ignores clicks while loading", async () => {
      const onClick = vi.fn();
      render(
        <Button loading onClick={onClick}>
          Saving
        </Button>,
      );
      await userEvent.setup().click(screen.getByRole("button"));
      expect(onClick).not.toHaveBeenCalled();
    });

    it("does not submit a form while loading, but does when not loading", () => {
      const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
      const { rerender } = render(
        <form onSubmit={onSubmit}>
          <Button type="submit" loading>
            Save
          </Button>
        </form>,
      );
      fireEvent.click(screen.getByRole("button"));
      expect(onSubmit).not.toHaveBeenCalled();

      rerender(
        <form onSubmit={onSubmit}>
          <Button type="submit">Save</Button>
        </form>,
      );
      fireEvent.click(screen.getByRole("button"));
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it("shows a decorative spinner and no spinner otherwise", () => {
      const { container, rerender } = render(<Button loading>Saving</Button>);
      expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      rerender(<Button>Save</Button>);
      expect(container.querySelector("svg")).not.toBeInTheDocument();
    });
  });

  describe("variants use only declared, contrast-checked role pairs", () => {
    const EXPECTED: Record<ButtonVariant, { classes: string[]; fg: string; bgs: string[] }> = {
      primary: { classes: ["bg-brand", "text-on-brand"], fg: "--t-on-brand", bgs: ["--t-brand"] },
      secondary: { classes: ["bg-surface", "text-fg"], fg: "--t-fg", bgs: ["--t-surface"] },
      danger: {
        classes: ["bg-danger-solid", "text-on-danger-solid"],
        fg: "--t-on-danger-solid",
        bgs: ["--t-danger-solid"],
      },
      ghost: { classes: ["text-link"], fg: "--t-link", bgs: ["--t-page", "--t-surface"] },
    };

    it.each(Object.keys(EXPECTED) as ButtonVariant[])("%s", (variant) => {
      const expected = EXPECTED[variant];
      for (const cls of expected.classes) expect(BUTTON_VARIANTS[variant]).toContain(cls);
      for (const bg of expected.bgs) {
        expect(
          CONTRAST_PAIRS.some((p) => p.fg === expected.fg && p.bg === bg),
          `${variant}: ${expected.fg} on ${bg} must be a declared contrast pair`,
        ).toBe(true);
      }
    });

    it("covers every variant", () => {
      expect(Object.keys(BUTTON_VARIANTS).sort()).toEqual(Object.keys(EXPECTED).sort());
    });

    it("the secondary variant has a strong border so it is visible as a button", () => {
      expect(BUTTON_VARIANTS.secondary).toContain("border-border-strong");
    });
  });

  it("can fill the available width and accept extra classes and attributes", () => {
    render(
      <Button fullWidth className="extra" data-testid="b" aria-describedby="hint">
        Save
      </Button>,
    );
    const button = screen.getByTestId("b");
    expect(button.className).toContain("w-full");
    expect(button.className).toContain("extra");
    expect(button).toHaveAttribute("aria-describedby", "hint");
  });

  it("never removes the focus outline (the global focus ring applies)", () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole("button").className).not.toMatch(/outline-none|focus:outline-none/);
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SkipLink } from "./SkipLink";
import { VisuallyHidden } from "./VisuallyHidden";

describe("SkipLink", () => {
  it("is a link to the main content with a clear name", () => {
    render(<SkipLink />);
    const link = screen.getByRole("link", { name: "Skip to main content" });
    expect(link).toHaveAttribute("href", "#main-content");
  });

  it("is the first thing keyboard users reach", async () => {
    const user = userEvent.setup();
    render(
      <>
        <SkipLink />
        <button type="button">Menu</button>
        <main id="main-content">content</main>
      </>,
    );
    await user.tab();
    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveFocus();
  });

  it("is hidden until focused, and becomes visible on focus", () => {
    render(<SkipLink />);
    const { className } = screen.getByRole("link");
    expect(className).toContain("sr-only");
    expect(className).toContain("focus:not-sr-only");
  });

  it("moves keyboard focus into the page content when activated", () => {
    render(
      <>
        <SkipLink />
        <main id="main-content">content</main>
      </>,
    );
    fireEvent.click(screen.getByRole("link"));
    const main = screen.getByRole("main");
    expect(main).toHaveFocus();
    expect(main).toHaveAttribute("tabindex", "-1"); // made focusable by code, not a tab stop
  });

  it("does not break the page when the target is missing (falls back to the browser)", () => {
    render(<SkipLink />);
    // fireEvent returns false only when a handler called preventDefault.
    expect(fireEvent.click(screen.getByRole("link"))).toBe(true);
  });

  it("supports a custom target and label", () => {
    render(
      <>
        <SkipLink targetId="lesson">Skip to the lesson</SkipLink>
        <section id="lesson">lesson</section>
      </>,
    );
    const link = screen.getByRole("link", { name: "Skip to the lesson" });
    expect(link).toHaveAttribute("href", "#lesson");
    fireEvent.click(link);
    expect(document.getElementById("lesson")).toHaveFocus();
  });
});

describe("VisuallyHidden", () => {
  it("gives an icon-only button its accessible name", () => {
    render(
      <button type="button">
        <VisuallyHidden>Close</VisuallyHidden>
        <svg aria-hidden="true" />
      </button>,
    );
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("is hidden visually (sr-only) but is not removed from the accessibility tree", () => {
    render(<VisuallyHidden>For screen readers</VisuallyHidden>);
    const el = screen.getByText("For screen readers");
    expect(el.className).toContain("sr-only");
    expect(el).not.toHaveAttribute("hidden");
    expect(el).not.toHaveAttribute("aria-hidden");
  });
});

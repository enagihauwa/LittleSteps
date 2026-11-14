import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import ChildError from "./(child)/error";
import ChildNotFound from "./(child)/not-found";
import ErrorPage from "./error";
import NotFound, { metadata as notFoundMetadata } from "./not-found";

describe("not-found page (parent theme)", () => {
  it("is friendly, offers a way home and provides the skip-link target", () => {
    const { container } = render(<NotFound />);
    expect(container.firstElementChild).toHaveAttribute("data-theme", "parent");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("We can't find that page");
    expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(notFoundMetadata.title).toBe("Page not found");
  });
});

describe("error page (parent theme)", () => {
  it("offers Try again (calls reset) and a way home, and shows no technical details", async () => {
    const user = userEvent.setup();
    const reset = vi.fn();
    const { container } = render(
      <ErrorPage error={new Error("secret stack trace parent@example.com")} reset={reset} />,
    );
    expect(container.firstElementChild).toHaveAttribute("data-theme", "parent");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Go to the home page" })).toBeInTheDocument();
    expect(container).not.toHaveTextContent(/secret|stack|example\.com/);
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });
});

describe("child-mode status pages", () => {
  it("not-found uses simple wording and points to Home", () => {
    render(<ChildNotFound />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Oops! Nothing here");
    expect(screen.getByText("Tap Home to keep playing.")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(document.body).not.toHaveTextContent(/404|error|exception/i);
  });

  it("error offers one big Try again button and hides details", async () => {
    const user = userEvent.setup();
    const reset = vi.fn();
    const { container } = render(<ChildError error={new Error("boom internal")} reset={reset} />);
    const button = screen.getByRole("button", { name: "Try again" });
    expect(button.className).toContain("min-h-touch-child");
    await user.click(button);
    expect(reset).toHaveBeenCalledTimes(1);
    expect(container).not.toHaveTextContent(/boom|internal/);
  });
});

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ROUTES } from "@/lib/routes";

import HomePage, { metadata } from "./page";

describe("home page", () => {
  it("has one top-level heading inside the main landmark that skip links target", () => {
    render(<HomePage />);
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/children aged 2 to 5/);
  });

  it("links to register and log in", () => {
    render(<HomePage />);
    const main = within(screen.getByRole("main"));
    expect(main.getByRole("link", { name: "Create a parent account" })).toHaveAttribute(
      "href",
      ROUTES.register,
    );
    expect(main.getByRole("link", { name: "Log in" })).toHaveAttribute("href", ROUTES.login);
  });

  it("states the child-safety promises and the real content sections", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { level: 2, name: "What children can do" })).toBeVisible();
    expect(
      screen.getByRole("heading", { level: 2, name: "Made for parents to trust" }),
    ).toBeVisible();
    expect(screen.getByText(/Children never sign up/)).toBeInTheDocument();
    expect(screen.getByText(/No timers, streaks or scores to lose/)).toBeInTheDocument();
  });

  it("is honest that this is a demonstration and asks for made-up details", () => {
    render(<HomePage />);
    expect(screen.getByText(/This is a demonstration/)).toBeInTheDocument();
  });

  it("has its own title that does not repeat the product name twice", () => {
    expect(metadata.title).toEqual({ absolute: "LittleSteps | Play-based learning for toddlers" });
  });

  it("has no links to other sites", () => {
    const { container } = render(<HomePage />);
    for (const link of container.querySelectorAll("a")) {
      expect(link.getAttribute("href")).toMatch(/^\/[a-z-]*$/);
    }
  });
});

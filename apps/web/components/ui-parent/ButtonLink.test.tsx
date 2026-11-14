import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BUTTON_VARIANTS } from "./Button";
import { ButtonLink } from "./ButtonLink";

describe("ButtonLink", () => {
  it("is a real link with the destination, and at least 44 px tall", () => {
    render(<ButtonLink href="/login">Log in</ButtonLink>);
    const link = screen.getByRole("link", { name: "Log in" });
    expect(link).toHaveAttribute("href", "/login");
    expect(link.className).toContain("min-h-touch-parent");
  });

  it.each(Object.keys(BUTTON_VARIANTS) as (keyof typeof BUTTON_VARIANTS)[])(
    "uses the declared %s button colours",
    (variant) => {
      render(
        <ButtonLink href="/x" variant={variant}>
          Go
        </ButtonLink>,
      );
      for (const cls of BUTTON_VARIANTS[variant].split(" ")) {
        expect(screen.getByRole("link", { name: "Go" }).className).toContain(cls);
      }
    },
  );

  it("keeps extra classes and passes through link props", () => {
    render(
      <ButtonLink href="/x" className="w-full" aria-label="Open">
        Go
      </ButtonLink>,
    );
    const link = screen.getByRole("link", { name: "Open" });
    expect(link.className).toContain("w-full");
  });
});

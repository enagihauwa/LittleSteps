import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PARENT_NAV, ROUTES } from "@/lib/routes";

import { AccountMenu } from "./AccountMenu";
import { AuthShell } from "./AuthShell";
import { ChildShell } from "./ChildShell";
import { MarketingShell } from "./MarketingShell";
import { ParentShell } from "./ParentShell";

const nav = vi.hoisted(() => ({
  pathname: "/dashboard",
  params: {} as Record<string, string>,
  back: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useParams: () => nav.params,
  useRouter: () => ({ back: nav.back, push: nav.push }),
}));

beforeEach(() => {
  nav.pathname = "/dashboard";
  nav.params = {};
  nav.back.mockClear();
  nav.push.mockClear();
});

describe("MarketingShell", () => {
  it("links to log in, create account and privacy, and shows the page content", () => {
    render(
      <MarketingShell>
        <main id="main-content">Hello</main>
      </MarketingShell>,
    );
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", ROUTES.login);
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute(
      "href",
      ROUTES.register,
    );
    expect(screen.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", ROUTES.privacy);
    expect(screen.getByRole("link", { name: "Terms" })).toHaveAttribute("href", ROUTES.terms);
    expect(screen.getByRole("link", { name: /LittleSteps/ })).toHaveAttribute("href", "/");
    expect(screen.getByRole("main")).toHaveTextContent("Hello");
  });

  it("has a banner and a footer landmark", () => {
    render(<MarketingShell>x</MarketingShell>);
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });
});

describe("AuthShell", () => {
  it("shows the logo link home and the page content", () => {
    render(<AuthShell>Form here</AuthShell>);
    expect(screen.getByRole("link", { name: /LittleSteps/ })).toHaveAttribute("href", "/");
    expect(screen.getByText("Form here")).toBeInTheDocument();
  });
});

describe("ParentShell", () => {
  it("has a main navigation with every parent destination", () => {
    render(<ParentShell>content</ParentShell>);
    const main = screen.getByRole("navigation", { name: "Main", hidden: true });
    for (const item of PARENT_NAV) {
      expect(within(main).getByRole("link", { name: item.label, hidden: true })).toHaveAttribute(
        "href",
        item.href,
      );
    }
  });

  it("marks only the current page with aria-current", () => {
    nav.pathname = "/children/abc";
    render(<ParentShell>content</ParentShell>);
    const current = screen
      .getAllByRole("link", { hidden: true })
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.map((link) => link.textContent)).toEqual(["Children"]);
  });

  it("renders the child-selector slot in the top bar", () => {
    render(<ParentShell childSelector={<span>Selector slot</span>}>content</ParentShell>);
    expect(within(screen.getByRole("banner")).getByText("Selector slot")).toBeInTheDocument();
  });

  it("phone menu: a Menu button toggles the navigation and reports its state", async () => {
    const user = userEvent.setup();
    render(<ParentShell>content</ParentShell>);
    const button = screen.getByRole("button", { name: "Menu" });
    const navigation = screen.getByRole("navigation", { name: "Main", hidden: true });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-controls", navigation.id);
    expect(navigation.className).toContain("hidden");

    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(navigation.className).not.toMatch(/(^| )hidden( |$)/);
  });

  it("phone menu closes after navigating to another page", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ParentShell>content</ParentShell>);
    const button = screen.getByRole("button", { name: "Menu" });
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");

    nav.pathname = "/settings";
    rerender(<ParentShell>content</ParentShell>);
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
  });

  it("puts the navigation before the page content so keyboard order follows the layout", () => {
    render(
      <ParentShell>
        <main id="main-content">Page</main>
      </ParentShell>,
    );
    const navigation = screen.getByRole("navigation", { name: "Main", hidden: true });
    const main = screen.getByRole("main");
    expect(
      navigation.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("every control is at least the parent touch size", () => {
    render(<ParentShell>content</ParentShell>);
    for (const control of [
      ...screen.getAllByRole("link", { hidden: true }),
      ...screen.getAllByRole("button"),
    ]) {
      expect(control.className).toContain("min-h-touch-parent");
    }
  });
});

describe("AccountMenu", () => {
  const items = [{ href: "/settings", label: "Settings" }];

  it("is closed by default and opens with its button", async () => {
    const user = userEvent.setup();
    render(<AccountMenu items={items} />);
    const button = screen.getByRole("button", { name: "Account" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();

    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");
  });

  it("Esc closes it and puts focus back on the button", async () => {
    const user = userEvent.setup();
    render(<AccountMenu items={items} />);
    const button = screen.getByRole("button", { name: "Account" });
    await user.click(button);
    await user.tab();
    expect(screen.getByRole("link", { name: "Settings" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("closes when you click elsewhere", async () => {
    const user = userEvent.setup();
    render(
      <>
        <AccountMenu items={items} />
        <p>Elsewhere</p>
      </>,
    );
    const button = screen.getByRole("button", { name: "Account" });
    await user.click(button);
    await user.click(screen.getByText("Elsewhere"));
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("closes when keyboard focus leaves it", async () => {
    const user = userEvent.setup();
    render(
      <>
        <AccountMenu items={items} />
        <button type="button">After</button>
      </>,
    );
    const button = screen.getByRole("button", { name: "Account" });
    await user.click(button);
    await user.tab(); // into Settings
    await user.tab(); // out to "After"
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
    expect(button).toHaveAttribute("aria-expanded", "false");
  });
});

describe("ChildShell", () => {
  it("offers Home, Back and Grown-ups, each with a name and the large child size", () => {
    render(<ChildShell>content</ChildShell>);
    const home = screen.getByRole("link", { name: "Home" });
    const back = screen.getByRole("button", { name: "Back" });
    const grownUps = screen.getByRole("link", { name: "Grown-ups" });
    expect(home).toHaveAttribute("href", ROUTES.play);
    expect(grownUps).toHaveAttribute("href", ROUTES.grownUps);
    for (const control of [home, back, grownUps]) {
      expect(control.className).toContain("min-h-touch-child");
    }
  });

  it("Home goes to the current child's home when a child is selected", () => {
    nav.params = { childId: "child 1" };
    render(<ChildShell>content</ChildShell>);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/play/child%201");
  });

  it("Back goes back when there is history, and Home when there is none", async () => {
    const user = userEvent.setup();
    render(<ChildShell>content</ChildShell>);

    vi.spyOn(window.history, "length", "get").mockReturnValue(3);
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(nav.back).toHaveBeenCalledTimes(1);
    expect(nav.push).not.toHaveBeenCalled();

    vi.spyOn(window.history, "length", "get").mockReturnValue(1);
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(nav.push).toHaveBeenCalledWith(ROUTES.play);
    vi.restoreAllMocks();
  });

  it("never links to another site and shows no account details", () => {
    const { container } = render(<ChildShell>content</ChildShell>);
    for (const link of container.querySelectorAll("a")) {
      const href = link.getAttribute("href") ?? "";
      expect(href.startsWith("/")).toBe(true);
      expect(href.startsWith("//")).toBe(false);
    }
    expect(container).not.toHaveTextContent(/account|email|log ?out|settings/i);
  });
});

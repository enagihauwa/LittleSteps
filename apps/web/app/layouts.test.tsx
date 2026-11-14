import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import AuthLayout from "./(auth)/layout";
import ChildLayout from "./(child)/layout";
import MarketingLayout from "./(marketing)/layout";
import ParentLayout from "./(parent)/layout";

// The shells read the router; these tests only care about the theme wrapper.
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useParams: () => ({}),
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

function wrapper(ui: React.ReactElement): HTMLElement {
  const { container } = render(ui);
  const el = container.firstElementChild;
  if (!(el instanceof HTMLElement)) throw new Error("layout rendered no wrapper element");
  return el;
}

describe("route-group layouts apply the right theme", () => {
  it("child routes use the child theme", () => {
    const el = wrapper(<ChildLayout>content</ChildLayout>);
    expect(el).toHaveAttribute("data-theme", "child");
    expect(el).toHaveTextContent("content");
  });

  it.each([
    ["marketing", MarketingLayout],
    ["auth", AuthLayout],
    ["parent", ParentLayout],
  ])("%s routes use the parent theme", (_name, Layout) => {
    const el = wrapper(<Layout>content</Layout>);
    expect(el).toHaveAttribute("data-theme", "parent");
    expect(el).toHaveTextContent("content");
  });

  it("every layout paints the themed page background and text roles (no raw colours)", () => {
    for (const Layout of [ChildLayout, MarketingLayout, AuthLayout, ParentLayout]) {
      const el = wrapper(<Layout>x</Layout>);
      expect(el.className).toContain("bg-page");
      expect(el.className).toContain("text-fg");
      expect(el.className).toContain("font-body");
    }
  });
});

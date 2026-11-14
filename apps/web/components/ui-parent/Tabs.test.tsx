import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Tabs } from "./Tabs";

const TABS = [
  { id: "summary", label: "Summary", content: <p>Summary content</p> },
  { id: "history", label: "History", content: <p>History content</p> },
  { id: "practice", label: "Practice", content: <p>Practice content</p> },
];

const renderTabs = (props: Partial<React.ComponentProps<typeof Tabs>> = {}) =>
  render(<Tabs label="Child sections" tabs={TABS} {...props} />);

const tab = (name: string) => screen.getByRole("tab", { name });

describe("Tabs (WAI-ARIA tabs pattern)", () => {
  it("exposes a labelled tablist, tabs and tab panels", () => {
    renderTabs();
    expect(screen.getByRole("tablist", { name: "Child sections" })).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    expect(screen.getByRole("tabpanel", { name: "Summary" })).toHaveTextContent("Summary content");
  });

  it("selects the first tab by default, or the defaultValue", () => {
    const first = renderTabs();
    expect(tab("Summary")).toHaveAttribute("aria-selected", "true");
    expect(tab("History")).toHaveAttribute("aria-selected", "false");
    first.unmount();
    renderTabs({ defaultValue: "history" });
    expect(tab("History")).toHaveAttribute("aria-selected", "true");
  });

  it("shows only the selected panel; the others stay in the page but hidden", () => {
    const { container } = renderTabs();
    expect(screen.getByText("Summary content")).toBeVisible();
    expect(container.querySelectorAll('[role="tabpanel"]')).toHaveLength(3);
    expect(screen.queryByRole("tabpanel", { name: "History" })).not.toBeInTheDocument(); // hidden = not in the a11y tree
    expect(screen.getByText("History content", { ignore: "" })).not.toBeVisible();
  });

  it("wires each tab to its panel (aria-controls and aria-labelledby)", () => {
    const { container } = renderTabs();
    for (const t of screen.getAllByRole("tab")) {
      const panel = container.querySelector(
        `#${CSS.escape(t.getAttribute("aria-controls") ?? "")}`,
      );
      expect(panel).toBeInTheDocument();
      expect(panel?.getAttribute("aria-labelledby")).toBe(t.id);
    }
  });

  it("changes tab on click", async () => {
    renderTabs();
    await userEvent.setup().click(tab("History"));
    expect(tab("History")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "History" })).toBeVisible();
  });

  describe("keyboard", () => {
    it("has ONE tab stop: only the selected tab is in the tab order (roving tabindex)", () => {
      renderTabs();
      expect(tab("Summary")).toHaveAttribute("tabindex", "0");
      expect(tab("History")).toHaveAttribute("tabindex", "-1");
      expect(tab("Practice")).toHaveAttribute("tabindex", "-1");
    });

    it("Tab enters the tablist on the selected tab, then leaves it", async () => {
      const user = userEvent.setup();
      render(
        <>
          <button type="button">Before</button>
          <Tabs label="Sections" tabs={TABS} defaultValue="history" />
        </>,
      );
      await user.tab();
      await user.tab();
      expect(tab("History")).toHaveFocus();
      await user.tab(); // goes on, not to the other tabs
      expect(tab("Practice")).not.toHaveFocus();
    });

    it("ArrowRight and ArrowLeft move focus and select, wrapping at the ends", async () => {
      const user = userEvent.setup();
      renderTabs();
      tab("Summary").focus();
      await user.keyboard("{ArrowRight}");
      expect(tab("History")).toHaveFocus();
      expect(tab("History")).toHaveAttribute("aria-selected", "true");
      await user.keyboard("{ArrowRight}{ArrowRight}");
      expect(tab("Summary")).toHaveFocus(); // wrapped from the last to the first
      await user.keyboard("{ArrowLeft}");
      expect(tab("Practice")).toHaveFocus(); // wrapped from the first to the last
    });

    it("Home and End jump to the first and last tab", async () => {
      const user = userEvent.setup();
      renderTabs({ defaultValue: "history" });
      tab("History").focus();
      await user.keyboard("{End}");
      expect(tab("Practice")).toHaveFocus();
      expect(tab("Practice")).toHaveAttribute("aria-selected", "true");
      await user.keyboard("{Home}");
      expect(tab("Summary")).toHaveFocus();
    });

    it("ignores other keys", async () => {
      const user = userEvent.setup();
      renderTabs();
      tab("Summary").focus();
      await user.keyboard("a{ArrowDown}");
      expect(tab("Summary")).toHaveAttribute("aria-selected", "true");
    });
  });

  describe("controlled use", () => {
    it("reports changes without switching by itself until the parent updates `value`", async () => {
      const onChange = vi.fn();
      renderTabs({ value: "summary", onChange });
      await userEvent.setup().click(tab("History"));
      expect(onChange).toHaveBeenCalledWith("history");
      expect(tab("Summary")).toHaveAttribute("aria-selected", "true");
    });

    it("follows the parent's value", async () => {
      function Controlled() {
        const [value, setValue] = useState("summary");
        return <Tabs label="Sections" tabs={TABS} value={value} onChange={setValue} />;
      }
      render(<Controlled />);
      await userEvent.setup().click(tab("Practice"));
      expect(tab("Practice")).toHaveAttribute("aria-selected", "true");
      expect(screen.getByRole("tabpanel", { name: "Practice" })).toBeVisible();
    });
  });

  it("every tab is at least 44 px tall", () => {
    renderTabs();
    for (const t of screen.getAllByRole("tab")) expect(t.className).toContain("min-h-touch-parent");
  });
});

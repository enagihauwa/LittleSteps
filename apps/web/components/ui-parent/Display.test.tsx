import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CONTRAST_PAIRS } from "@/styles/contrast-pairs";

import { Alert, ALERT_TONES, type AlertTone } from "./Alert";
import { Badge, BADGE_TONES, type BadgeTone } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { EmptyState } from "./EmptyState";
import { Skeleton, SkeletonGroup } from "./Skeleton";

const declared = (fg: string, bg: string): boolean =>
  CONTRAST_PAIRS.some((p) => p.fg === fg && p.bg === bg);

describe("Alert", () => {
  it("announces errors at once (role=alert) and everything else politely (role=status)", () => {
    const { rerender } = render(<Alert tone="danger">Could not sign in</Alert>);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not sign in");
    rerender(<Alert tone="success">Saved</Alert>);
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
    rerender(<Alert tone="hint">Tip</Alert>);
    expect(screen.getByRole("status")).toHaveTextContent("Tip");
  });

  it("shows an optional title above the message", () => {
    render(
      <Alert tone="success" title="Saved">
        Your changes were saved.
      </Alert>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("SavedYour changes were saved.");
  });

  it("gives each tone its own icon shape and hides the icon from assistive technology", () => {
    const shapes = (["success", "hint", "danger"] as AlertTone[]).map((tone) => {
      const { container, unmount } = render(<Alert tone={tone}>x</Alert>);
      const svg = container.querySelector("svg");
      expect(svg).toHaveAttribute("aria-hidden", "true");
      const d = svg?.querySelector("path")?.getAttribute("d");
      unmount();
      return d;
    });
    expect(new Set(shapes).size).toBe(3);
  });

  it("offers a Dismiss button (44 px target) only when it can be dismissed", async () => {
    const onDismiss = vi.fn();
    const { rerender } = render(<Alert tone="hint">Tip</Alert>);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(
      <Alert tone="hint" onDismiss={onDismiss}>
        Tip
      </Alert>,
    );
    const button = screen.getByRole("button", { name: "Dismiss" });
    expect(button.className).toContain("min-h-touch-parent");
    await userEvent.setup().click(button);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  describe("tones use only declared, contrast-checked pairs", () => {
    const PAIRS: Record<AlertTone, [string, string]> = {
      success: ["--t-success-fg", "--t-success-bg"],
      hint: ["--t-hint-fg", "--t-hint-bg"],
      danger: ["--t-danger-fg", "--t-danger-bg"],
    };
    it.each(Object.keys(PAIRS) as AlertTone[])("%s", (tone) => {
      expect(ALERT_TONES[tone]).toContain(`bg-${tone === "danger" ? "danger" : tone}`);
      expect(declared(...PAIRS[tone])).toBe(true);
    });
  });
});

describe("Badge", () => {
  it("is plain text in a pill (meaning never depends on colour)", () => {
    render(<Badge tone="success">Completed</Badge>);
    expect(screen.getByText("Completed")).toBeInTheDocument();
  });

  describe("tones use only declared, contrast-checked pairs", () => {
    const PAIRS: Record<BadgeTone, [string, string]> = {
      neutral: ["--t-fg", "--t-page"],
      success: ["--t-success-fg", "--t-success-bg"],
      hint: ["--t-hint-fg", "--t-hint-bg"],
      danger: ["--t-danger-fg", "--t-danger-bg"],
    };
    it.each(Object.keys(PAIRS) as BadgeTone[])("%s", (tone) => {
      expect(Object.keys(BADGE_TONES)).toContain(tone);
      expect(declared(...PAIRS[tone])).toBe(true);
    });
  });
});

describe("Card", () => {
  it("with a title is a labelled region with a real heading", () => {
    render(<Card title="Child profiles">content</Card>);
    const region = screen.getByRole("region", { name: "Child profiles" });
    expect(
      within(region).getByRole("heading", { level: 2, name: "Child profiles" }),
    ).toBeInTheDocument();
    expect(region).toHaveTextContent("content");
  });

  it("lets the page choose the heading level to keep heading order correct", () => {
    render(
      <Card title="Details" headingLevel={4}>
        x
      </Card>,
    );
    expect(screen.getByRole("heading", { level: 4, name: "Details" })).toBeInTheDocument();
  });

  it("without a title is not a landmark and has no heading", () => {
    render(<Card>just content</Card>);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(screen.getByText("just content")).toBeInTheDocument();
  });

  it("shows a footer", () => {
    render(
      <Card title="T" footer={<Button>Save</Button>}>
        body
      </Card>,
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });
});

describe("EmptyState", () => {
  it("always says what is empty and can offer the next step", () => {
    render(
      <EmptyState
        icon="🧒"
        title="No children yet"
        description="Add a child to start."
        action={<Button>Add a child</Button>}
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "No children yet" })).toBeInTheDocument();
    expect(screen.getByText("Add a child to start.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add a child" })).toBeInTheDocument();
    expect(screen.getByText("🧒")).toHaveAttribute("aria-hidden", "true");
  });

  it("works with only a title and a custom heading level", () => {
    render(<EmptyState title="Nothing here" headingLevel={3} />);
    expect(screen.getByRole("heading", { level: 3, name: "Nothing here" })).toBeInTheDocument();
  });
});

describe("Skeleton", () => {
  it("is decorative (hidden from assistive technology)", () => {
    const { container } = render(<Skeleton className="h-6 w-48" />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(container.firstElementChild?.className).toContain("h-6");
  });

  it("a group tells screen-reader users that something is loading", () => {
    render(
      <SkeletonGroup label="Loading progress">
        <Skeleton />
      </SkeletonGroup>,
    );
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveTextContent("Loading progress");
  });

  it("defaults the spoken text to 'Loading'", () => {
    render(
      <SkeletonGroup>
        <Skeleton />
      </SkeletonGroup>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MAX_DOTS, normaliseProgress, ProgressDots } from "./ProgressDots";

const states = (container: HTMLElement): string[] =>
  [...container.querySelectorAll("[data-state]")].map(
    (dot) => dot.getAttribute("data-state") ?? "",
  );

describe("ProgressDots", () => {
  it("is announced as one progress indicator with a spoken position", () => {
    render(<ProgressDots total={5} current={1} />);
    const bar = screen.getByRole("progressbar", { name: "Activity 2 of 5" });
    expect(bar).toHaveAttribute("aria-valuemin", "1");
    expect(bar).toHaveAttribute("aria-valuemax", "5");
    expect(bar).toHaveAttribute("aria-valuenow", "2");
    expect(bar).toHaveAttribute("aria-valuetext", "2 of 5");
  });

  it("marks done, current and upcoming dots so position never depends on colour alone", () => {
    const { container } = render(<ProgressDots total={5} current={2} />);
    expect(states(container)).toEqual(["done", "done", "current", "todo", "todo"]);
  });

  it("makes the current dot bigger and ringed, and done dots solid, upcoming hollow", () => {
    const { container } = render(<ProgressDots total={3} current={1} />);
    const [done, current, todo] = [...container.querySelectorAll("[data-state]")].map((d) =>
      d.getAttribute("class"),
    );
    expect(current).toContain("size-6");
    expect(current).toContain("ring-4");
    expect(done).toContain("size-4");
    expect(done).toContain("bg-brand");
    expect(todo).toContain("bg-surface");
    expect(todo).toContain("border-border-strong");
  });

  it("hides the dots themselves from assistive technology", () => {
    const { container } = render(<ProgressDots total={4} current={0} />);
    for (const dot of container.querySelectorAll("[data-state]")) {
      expect(dot).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("lets the spoken text be replaced", () => {
    render(<ProgressDots total={3} current={0} label="Lesson progress" />);
    expect(screen.getByRole("progressbar", { name: "Lesson progress" })).toBeInTheDocument();
  });

  it("handles the first, last and only step", () => {
    const first = render(<ProgressDots total={3} current={0} />);
    expect(states(first.container)).toEqual(["current", "todo", "todo"]);
    first.unmount();
    const last = render(<ProgressDots total={3} current={2} />);
    expect(states(last.container)).toEqual(["done", "done", "current"]);
    last.unmount();
    const only = render(<ProgressDots total={1} current={0} />);
    expect(states(only.container)).toEqual(["current"]);
  });

  describe("keeps unusual input sensible", () => {
    it.each([
      [5, -3, 5, 0],
      [5, 99, 5, 4],
      [5, 2.8, 5, 2],
      [0, 0, 1, 0],
      [-4, 3, 1, 0],
      [25, 3, MAX_DOTS, 3],
      [Number.NaN, 2, 1, 0],
      [5, Number.NaN, 5, 0],
    ])(
      "normaliseProgress(%s, %s) is total %s, current %s",
      (total, current, expectedTotal, expectedCurrent) => {
        expect(normaliseProgress(total, current)).toEqual({
          total: expectedTotal,
          current: expectedCurrent,
        });
      },
    );

    it("applies it to what is drawn and announced", () => {
      const { container } = render(<ProgressDots total={500} current={-2} />);
      expect(states(container)).toHaveLength(MAX_DOTS);
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    });
  });
});

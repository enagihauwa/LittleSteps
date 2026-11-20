import { ACTIVITY_TYPES } from "@littlesteps/shared";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoA11yViolations } from "@/test-utils/axe";

import { SEED_CONTENT } from "../../../../../../prisma/seed-data";
import type { ActivityData, ActivityOption, ActivityQuestion } from "../contract";
import { RENDERERS } from "../renderers";
import { binIcon, binsOf, itemsOf } from "./SortingRenderer";

const play = vi.fn((_arg?: { text?: string }) =>
  Promise.resolve({ kind: "speech", ended: Promise.resolve() }),
);
vi.mock("@/hooks/useAudio", () => ({
  useAudio: () => ({ play, muted: false, setMuted: vi.fn() }),
}));
vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level: "full", reduced: false }),
}));

const Sorting = RENDERERS.SORTING!;
beforeEach(() => {
  play.mockClear();
  vi.spyOn(Math, "random").mockReturnValue(0.3);
});

const item = (id: string, label: string, bin: string): ActivityOption => ({
  id,
  label,
  mediaKey: null,
  audioKey: null,
  isCorrect: false,
  matchGroup: bin,
});
const bins = [
  { key: "fruit", label: "Fruit" },
  { key: "vegetable", label: "Vegetable" },
];
const things: [string, string][] = [
  ["apple", "fruit"],
  ["banana", "fruit"],
  ["carrot", "vegetable"],
  ["corn", "vegetable"],
];
const question = (): ActivityQuestion => ({
  id: "q",
  prompt: "Put each one in the right basket",
  mediaKey: null,
  audioKey: null,
  options: things.map(([n, b]) => item(n, n, b)),
});
const activityOf = (config: Record<string, unknown> = { bins }, q = question()): ActivityData => ({
  id: "a",
  lessonId: "l",
  type: "SORTING",
  title: "Fruit or vegetable?",
  instruction: null,
  audioKey: null,
  config,
  questions: [q],
});
const thing = (name: string) => screen.getByRole("button", { name });
const box = (label: string) => screen.getByRole("button", { name: `${label} box` });
const said = () => document.querySelector("[data-said]")?.textContent;

describe("sorting helpers", () => {
  it("reads 2 to 4 bins with a key and a label, and rejects the rest", () => {
    expect(binsOf({ bins })).toEqual(bins);
    expect(binsOf({})).toBeNull();
    expect(binsOf({ bins: [bins[0]] })).toBeNull();
    expect(binsOf({ bins: [...bins, ...bins, bins[0]] })).toBeNull();
    expect(binsOf({ bins: [bins[0], bins[0]] })).toBeNull(); // duplicate keys
    expect(binsOf({ bins: [{ key: "a" }, { key: "b", label: "B" }] })).toBeNull();
  });

  it("an item must belong to one of the bins", () => {
    expect(itemsOf(question(), bins)).not.toBeNull();
    expect(
      itemsOf({ ...question(), options: [...question().options, item("x", "x", "metal")] }, bins),
    ).toBeNull();
  });

  it("every bin has a picture, so it is never only a colour", () => {
    expect(binIcon("red")).toBe("🔴");
    expect(binIcon("circle")).toBeTruthy();
    expect(binIcon("fruit")).toBe("🍎");
    expect(binIcon("water")).toBe("🌊");
    expect(binIcon("nothing-known")).toBe("📦");
  });
});

describe("the sorting renderer", () => {
  it("shows every thing and every box, each box with its picture, name and a hear button", () => {
    render(<Sorting activity={activityOf()} onComplete={vi.fn()} onHint={vi.fn()} />);
    for (const [n] of things) expect(thing(n)).toBeInTheDocument();
    for (const b of bins) {
      expect(box(b.label)).toBeInTheDocument();
      expect(box(b.label).textContent).toContain(b.label);
      expect(screen.getByRole("button", { name: `Hear ${b.label}` })).toBeInTheDocument();
    }
  });

  it("hearing a box says its name, and nothing is spoken by itself", async () => {
    const user = userEvent.setup();
    render(<Sorting activity={activityOf()} onComplete={vi.fn()} onHint={vi.fn()} />);
    expect(play).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Hear Vegetable" }));
    expect(play).toHaveBeenCalledWith({ text: "Vegetable" });
  });

  it("tap a thing and then its box: it goes in and is written inside the box", async () => {
    const user = userEvent.setup();
    render(<Sorting activity={activityOf()} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(thing("apple"));
    expect(said()).toBe("Picked up apple. Now tap its box.");
    await user.click(box("Fruit"));
    expect(said()).toBe("apple is in the Fruit box.");
    expect(document.querySelector('[data-inside="fruit"]')?.textContent).toContain("apple");
    expect(screen.queryByRole("button", { name: "apple" })).toBeNull(); // gone from the pile
  });

  it("works the other way round: the box first, then the thing", async () => {
    const user = userEvent.setup();
    render(<Sorting activity={activityOf()} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(box("Vegetable"));
    await user.click(thing("carrot"));
    expect(document.querySelector('[data-inside="vegetable"]')?.textContent).toContain("carrot");
  });

  it("a thing in the wrong box goes back gently and stays in the pile", async () => {
    const user = userEvent.setup();
    render(<Sorting activity={activityOf()} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(thing("apple"));
    await user.click(box("Vegetable"));
    expect(said()).toBe("apple does not go in the Vegetable box. It goes back.");
    expect(document.querySelector("[data-feedback=retry]")).not.toBeNull();
    expect(thing("apple")).toBeInTheDocument();
    expect(document.querySelector('[data-inside="vegetable"]')).toBeNull();
    expect(said()).not.toMatch(/wrong|incorrect/i);
  });

  it("after two tries the right box glows and onHint is called once", async () => {
    const user = userEvent.setup();
    const onHint = vi.fn();
    render(<Sorting activity={activityOf()} onComplete={vi.fn()} onHint={onHint} />);
    await user.click(thing("apple"));
    await user.click(box("Vegetable"));
    await user.click(thing("apple"));
    await user.click(box("Vegetable"));
    expect(box("Fruit")).toHaveAttribute("data-hint", "true");
    expect(onHint).toHaveBeenCalledTimes(1);
    await user.click(thing("apple"));
    await user.click(box("Fruit"));
    expect(document.querySelector("[data-hint=true]")).toBeNull();
  });

  it("when everything is sorted it says so, and All done completes once with the misses", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(<Sorting activity={activityOf()} onComplete={onComplete} onHint={vi.fn()} />);
    await user.click(thing("carrot"));
    await user.click(box("Fruit")); // one miss
    for (const [n, b] of things) {
      await user.click(thing(n));
      await user.click(box(bins.find((x) => x.key === b)!.label));
    }
    expect(said()).toBe("Everything is sorted!");
    expect(onComplete).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "All done" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ misses: 1 });
  });

  it("is playable from the keyboard alone", async () => {
    const user = userEvent.setup();
    render(<Sorting activity={activityOf()} onComplete={vi.fn()} onHint={vi.fn()} />);
    thing("corn").focus();
    await user.keyboard("{Enter}");
    box("Vegetable").focus();
    await user.keyboard(" ");
    expect(document.querySelector('[data-inside="vegetable"]')?.textContent).toContain("corn");
  });

  it("tapping the picked thing again puts it back", async () => {
    const user = userEvent.setup();
    render(<Sorting activity={activityOf()} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(thing("apple"));
    await user.click(thing("apple"));
    expect(thing("apple")).toHaveAttribute("aria-pressed", "false");
    expect(said()).toBe("Put back.");
  });

  it("two taps in one frame sort a thing once", async () => {
    const { act } = await import("@testing-library/react");
    render(<Sorting activity={activityOf()} onComplete={vi.fn()} onHint={vi.fn()} />);
    act(() => {
      thing("apple").click();
      box("Fruit").click();
      box("Fruit").click();
    });
    expect(document.querySelectorAll('[data-inside="fruit"] > span')).toHaveLength(1);
  });

  it.each([
    ["no bins", activityOf({})],
    [
      "an item with no box",
      activityOf(
        { bins },
        { ...question(), options: [item("z", "z", "metal"), item("y", "y", "fruit")] },
      ),
    ],
  ])("%s: skipped kindly instead of blocking the child", async (_l, activity) => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(<Sorting activity={activity} onComplete={onComplete} onHint={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
  });

  it("has no accessibility violations: at the start, with a thing picked, and when done", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Sorting activity={activityOf()} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    await expectNoA11yViolations(container);
    await user.click(thing("apple"));
    await expectNoA11yViolations(container);
    await user.click(box("Fruit"));
    for (const [n, b] of things.slice(1)) {
      await user.click(thing(n));
      await user.click(box(bins.find((x) => x.key === b)!.label));
    }
    await expectNoA11yViolations(container);
  });
});

describe("every seeded sorting activity through the real registry", () => {
  const all = SEED_CONTENT.categories.flatMap((c) =>
    c.lessons.flatMap((l) =>
      l.activities
        .filter((a) => a.type === "SORTING")
        .map((a) => ({ name: `${c.slug} / ${l.slug} / ${a.title}`, activity: a })),
    ),
  );

  it("covers colour, shape, fruit or vegetable and transport sorting", () => {
    expect(all.length).toBeGreaterThanOrEqual(4);
  });

  it.each(all.map((a) => [a.name, a.activity] as const))(
    "%s: valid bins with pictures, and it can be sorted to completion",
    async (_n, seeded) => {
      const user = userEvent.setup();
      const config = seeded.config as Record<string, unknown>;
      const seededBins = binsOf(config)!;
      expect(seededBins).not.toBeNull();
      for (const b of seededBins) expect(binIcon(b.key)).not.toBe("📦");
      const q = seeded.questions[0]!;
      const options: ActivityOption[] = (q.options ?? []).map((o, k) => ({
        id: `o${k}`,
        label: o.label ?? null,
        mediaKey: o.mediaKey ?? null,
        audioKey: null,
        isCorrect: false,
        matchGroup: o.matchGroup ?? null,
      }));
      const onComplete = vi.fn();
      render(
        <Sorting
          activity={activityOf(config, {
            id: "q",
            prompt: q.prompt ?? null,
            mediaKey: null,
            audioKey: null,
            options,
          })}
          onComplete={onComplete}
          onHint={vi.fn()}
        />,
      );
      for (const o of options) {
        await user.click(screen.getByRole("button", { name: o.label! }));
        await user.click(box(seededBins.find((b) => b.key === o.matchGroup)!.label));
      }
      await user.click(screen.getByRole("button", { name: "All done" }));
      expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
    },
  );
});

describe("the renderer registry", () => {
  it("has a renderer for every activity type the app has", () => {
    expect(Object.keys(RENDERERS).sort()).toEqual([...ACTIVITY_TYPES].sort());
  });
});

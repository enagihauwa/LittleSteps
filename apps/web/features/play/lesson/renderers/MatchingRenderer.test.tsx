import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoA11yViolations } from "@/test-utils/axe";

import { SEED_CONTENT } from "../../../../../../prisma/seed-data";
import type { ActivityData, ActivityOption, ActivityQuestion } from "../contract";
import { MatchingRenderer } from "./MatchingRenderer";
import { pairsOf } from "./MatchingRenderer";

const play = vi.fn((_arg?: { text?: string }) =>
  Promise.resolve({ kind: "speech", ended: Promise.resolve() }),
);
vi.mock("@/hooks/useAudio", () => ({
  useAudio: () => ({ play, muted: false, setMuted: vi.fn() }),
}));
vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level: "full", reduced: false }),
}));

const Matching = MatchingRenderer;
beforeEach(() => {
  play.mockClear();
  vi.spyOn(Math, "random").mockReturnValue(0.3);
});

const option = (id: string, label: string, group: string | null): ActivityOption => ({
  id,
  label,
  mediaKey: null,
  audioKey: null,
  isCorrect: false,
  matchGroup: group,
});
const colours: [string, string][] = [
  ["red", "apple"],
  ["yellow", "banana"],
  ["green", "frog"],
];
const question = (pairs = colours): ActivityQuestion => ({
  id: "q",
  prompt: "Match each colour to something that colour",
  mediaKey: null,
  audioKey: null,
  options: [
    ...pairs.map(([a], i) => option(`l${i}`, a, a)),
    ...pairs.map(([a, b], i) => option(`r${i}`, b, a)),
  ],
});
const activityOf = (questions: ActivityQuestion[]): ActivityData => ({
  id: "a",
  lessonId: "l",
  type: "MATCHING",
  title: "Match",
  instruction: null,
  audioKey: null,
  config: { pairs: 3 },
  questions,
});
const btn = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });
const said = () => document.querySelector("[data-said]")?.textContent;

describe("pairsOf", () => {
  it("puts the first of each group on the left and the second on the right", () => {
    const pairs = pairsOf(question())!;
    expect(pairs.map((p) => [p.left.label, p.right.label])).toEqual(colours);
  });

  it("rejects a question that is not a set of 2 to 6 pairs", () => {
    expect(pairsOf({ ...question(), options: [] })).toBeNull();
    expect(pairsOf({ ...question(), options: question().options.slice(0, 2) })).toBeNull(); // one pair
    expect(
      pairsOf({ ...question(), options: [...question().options, option("x", "x", "red")] }),
    ).toBeNull();
    expect(
      pairsOf({ ...question(), options: [...question().options, option("y", "y", null)] }),
    ).toBeNull();
  });
});

describe("the matching renderer: tap and tap", () => {
  it("shows every item as a named button, nothing matched, and asks to tap", () => {
    render(<Matching activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    for (const [a, b] of colours) {
      expect(btn(a)).toBeInTheDocument();
      expect(btn(b)).toBeInTheDocument();
    }
    expect(screen.getByText("Matched 0 of 3")).toBeInTheDocument();
    expect(
      screen.getByText("Tap an item, then tap its match. You can drag too."),
    ).toBeInTheDocument();
  });

  it("tap an item and then its match: the pair is locked, numbered, and announced", async () => {
    const user = userEvent.setup();
    render(<Matching activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(btn("red"));
    expect(btn("red")).toHaveAttribute("aria-pressed", "true");
    expect(said()).toBe("Picked up red. Now tap its match.");
    await user.click(btn("apple"));
    expect(said()).toBe("Matched red with apple.");
    expect(btn("red")).toBeDisabled();
    expect(btn("apple")).toBeDisabled();
    expect(btn("red")).toHaveAttribute("data-matched", "1");
    expect(btn("apple")).toHaveAttribute("data-matched", "1");
    expect(screen.getByText("Matched 1 of 3")).toBeInTheDocument();
  });

  it("works in the other order too (the match first)", async () => {
    const user = userEvent.setup();
    render(<Matching activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(btn("banana"));
    await user.click(btn("yellow"));
    expect(btn("yellow")).toHaveAttribute("data-matched", "1");
  });

  it("tapping the picked item again puts it back; tapping another on the same side switches", async () => {
    const user = userEvent.setup();
    render(<Matching activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(btn("red"));
    await user.click(btn("red"));
    expect(btn("red")).toHaveAttribute("aria-pressed", "false");
    expect(said()).toBe("Put back.");
    await user.click(btn("red"));
    await user.click(btn("green"));
    expect(btn("red")).toHaveAttribute("aria-pressed", "false");
    expect(btn("green")).toHaveAttribute("aria-pressed", "true");
  });

  it("a wrong match snaps back with gentle words, and nothing is locked", async () => {
    const user = userEvent.setup();
    render(<Matching activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(btn("red"));
    await user.click(btn("banana"));
    expect(said()).toBe("red does not go with banana. It goes back.");
    expect(document.querySelector("[data-feedback=retry]")?.textContent).toBeTruthy();
    expect(btn("red")).toBeEnabled();
    expect(btn("banana")).toBeEnabled();
    expect(btn("red")).toHaveAttribute("aria-pressed", "false");
    expect(said()).not.toMatch(/wrong|incorrect/i);
  });

  it("after two misses the right partner glows and onHint is called once; the pair still matches", async () => {
    const user = userEvent.setup();
    const onHint = vi.fn();
    render(<Matching activity={activityOf([question()])} onComplete={vi.fn()} onHint={onHint} />);
    await user.click(btn("red"));
    await user.click(btn("banana"));
    await user.click(btn("red"));
    await user.click(btn("frog"));
    expect(btn("apple")).toHaveAttribute("data-hint", "true");
    expect(onHint).toHaveBeenCalledTimes(1);
    await user.click(btn("red"));
    await user.click(btn("banana")); // third miss: reveal
    expect(document.querySelector("[data-feedback=reveal]")).not.toBeNull();
    expect(btn("apple")).toHaveAttribute("data-hint", "true");
    expect(onHint).toHaveBeenCalledTimes(1);
    await user.click(btn("red"));
    await user.click(btn("apple"));
    expect(btn("red")).toHaveAttribute("data-matched", "1");
    expect(document.querySelector("[data-hint=true]")).toBeNull();
  });

  it("completes once, after every pair is matched, with the misses", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(
      <Matching activity={activityOf([question()])} onComplete={onComplete} onHint={vi.fn()} />,
    );
    await user.click(btn("red"));
    await user.click(btn("frog")); // one miss
    for (const [a, b] of colours) {
      await user.click(btn(a));
      await user.click(btn(b));
    }
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ misses: 1 });
  });

  it("is playable from the keyboard alone: Tab to an item, Enter, Tab to its match, Enter", async () => {
    const user = userEvent.setup();
    render(<Matching activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    btn("red").focus();
    await user.keyboard("{Enter}");
    expect(btn("red")).toHaveAttribute("aria-pressed", "true");
    btn("apple").focus();
    await user.keyboard(" ");
    expect(btn("red")).toHaveAttribute("data-matched", "1");
  });

  it("two taps in one frame cannot match a pair twice or complete twice", async () => {
    const { act } = await import("@testing-library/react");
    const onComplete = vi.fn();
    render(
      <Matching
        activity={activityOf([
          question([
            ["red", "apple"],
            ["blue", "whale"],
          ]),
        ])}
        onComplete={onComplete}
        onHint={vi.fn()}
      />,
    );
    act(() => {
      btn("red").click();
      btn("apple").click();
      btn("blue").click();
      btn("whale").click();
      btn("whale").click();
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("skips a question it cannot play", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(
      <Matching
        activity={activityOf([{ ...question(), options: [] }])}
        onComplete={onComplete}
        onHint={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
  });

  it("has no accessibility violations, plain, picked up and after a match", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Matching activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    await expectNoA11yViolations(container);
    await user.click(btn("red"));
    await expectNoA11yViolations(container);
    await user.click(btn("apple"));
    await expectNoA11yViolations(container);
  });
});

describe("every seeded matching activity through the real registry", () => {
  const all = SEED_CONTENT.categories.flatMap((c) =>
    c.lessons.flatMap((l) =>
      l.activities
        .filter((a) => a.type === "MATCHING")
        .map((a) => ({ name: `${c.slug} / ${l.slug}`, activity: a })),
    ),
  );

  it("covers every category that has matching", () => {
    expect(all.length).toBeGreaterThanOrEqual(10);
  });

  it.each(all.map((a) => [a.name, a.activity] as const))(
    "%s: every question has valid pairs and can be matched to completion",
    async (_name, seeded) => {
      const user = userEvent.setup();
      const questions: ActivityQuestion[] = seeded.questions.map((q, i) => ({
        id: `q${i}`,
        prompt: q.prompt ?? null,
        mediaKey: null,
        audioKey: null,
        options: (q.options ?? []).map((o, k) => ({
          id: `q${i}o${k}`,
          label: o.label ?? null,
          mediaKey: o.mediaKey ?? null,
          audioKey: null,
          isCorrect: false,
          matchGroup: o.matchGroup ?? null,
        })),
      }));
      for (const q of questions) expect(pairsOf(q)).not.toBeNull();
      const onComplete = vi.fn();
      const data: ActivityData = { ...activityOf(questions), config: seeded.config ?? {} };
      render(<Matching activity={data} onComplete={onComplete} onHint={vi.fn()} />);
      for (const q of questions) {
        for (const p of pairsOf(q)!) {
          const lefts = screen
            .getAllByRole("button")
            .filter((b) => b.getAttribute("data-side") === "left");
          const rights = screen
            .getAllByRole("button")
            .filter((b) => b.getAttribute("data-side") === "right");
          const left = lefts.find((b) => b.textContent?.includes(p.left.label ?? ""))!;
          const right = rights.find((b) => b.textContent?.includes(p.right.label ?? ""))!;
          await user.click(left);
          await user.click(right);
        }
      }
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
    },
  );
});

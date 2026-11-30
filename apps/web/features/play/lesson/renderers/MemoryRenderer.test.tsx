import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MotionLevel } from "@/lib/motion-level";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { SEED_CONTENT } from "../../../../../../prisma/seed-data";
import type { ActivityData, ActivityOption, ActivityQuestion } from "../contract";
import { seededShuffle } from "./ChoiceRenderer";
import { MemoryRenderer } from "./MemoryRenderer";
import { cardsOf, TURN_BACK_MS } from "./MemoryRenderer";

const play = vi.fn((_arg?: { text?: string }) =>
  Promise.resolve({ kind: "speech", ended: Promise.resolve() }),
);
vi.mock("@/hooks/useAudio", () => ({
  useAudio: () => ({ play, muted: false, setMuted: vi.fn() }),
}));
let level: MotionLevel = "full";
vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level, reduced: level !== "full" }),
}));

const Memory = MemoryRenderer;

beforeEach(() => {
  play.mockClear();
  level = "full";
  vi.spyOn(Math, "random").mockReturnValue(0.3);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const card = (id: string, label: string): ActivityOption => ({
  id,
  label,
  mediaKey: null,
  audioKey: null,
  isCorrect: false,
  matchGroup: label,
});
const animals = ["cow", "pig", "dog"];
const question = (names = animals): ActivityQuestion => ({
  id: "q",
  prompt: "Find the matching animals",
  mediaKey: null,
  audioKey: null,
  options: names.flatMap((n) => [card(`${n}-a`, n), card(`${n}-b`, n)]),
});
const activityOf = (questions: ActivityQuestion[]): ActivityData => ({
  id: "a",
  lessonId: "l",
  type: "MEMORY",
  title: "Find the pairs",
  instruction: null,
  audioKey: null,
  config: { pairs: 3 },
  questions,
});
const hidden = () => screen.getAllByRole("button", { name: /face down/ });
/** The two cards of an animal, in the order they sit on screen, found through the same seeded shuffle. */
function positions(q = question()) {
  return seededShuffle(q.options, 0.3 * 2 ** 31 + 0).map((o) => o.id);
}
const cardEls = () => screen.getAllByRole("button").filter((b) => b.hasAttribute("data-face"));
const byId = (id: string, q = question()) => {
  const at = positions(q).indexOf(id);
  return cardEls()[at] as HTMLElement;
};
const said = () => document.querySelector("[data-said]")?.textContent;

describe("cardsOf", () => {
  it("accepts 2 to 8 groups of exactly two cards", () => {
    expect(cardsOf(question())).not.toBeNull();
    expect(cardsOf(question(["a", "b"]))).not.toBeNull();
    expect(cardsOf(question(["a", "b", "c", "d", "e", "f", "g", "h"]))).not.toBeNull();
  });
  it("rejects anything else", () => {
    expect(cardsOf(question(["a"]))).toBeNull();
    expect(cardsOf(question(["a", "b", "c", "d", "e", "f", "g", "h", "i"]))).toBeNull();
    expect(
      cardsOf({ ...question(), options: [...question().options, card("x", "cow")] }),
    ).toBeNull();
    expect(
      cardsOf({ ...question(), options: [{ ...card("y", "z"), matchGroup: null }] }),
    ).toBeNull();
  });
});

describe("the memory renderer", () => {
  it("starts with every card face down, with no counter or score", () => {
    render(<Memory activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    expect(hidden()).toHaveLength(6);
    expect(document.body.textContent).not.toMatch(/moves|score|time|\d+ of \d+/i);
  });

  it("the shuffle is stable for a play and the test knows where the cards are", () => {
    render(<Memory activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    expect(cardEls()).toHaveLength(6);
    expect(byId("cow-a")).toBeInTheDocument();
  });

  it("turning a card shows its name and announces it", async () => {
    const user = userEvent.setup();
    render(<Memory activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(byId("cow-a"));
    expect(byId("cow-a")).toHaveAttribute("data-face", "up");
    expect(byId("cow-a")).toHaveAccessibleName("cow");
    expect(said()).toBe("Turned over: cow. Find its pair.");
  });

  it("a matching pair stays face up, is locked and announced", async () => {
    const user = userEvent.setup();
    render(<Memory activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(byId("cow-a"));
    await user.click(byId("cow-b"));
    expect(byId("cow-a")).toHaveAttribute("data-matched", "true");
    expect(byId("cow-b")).toHaveAttribute("data-matched", "true");
    expect(byId("cow-a")).toBeDisabled();
    expect(said()).toBe("A pair! Two cow.");
  });

  it("a mismatch turns back after a gentle pause, and cards cannot be turned during it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Memory activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(byId("cow-a"));
    await user.click(byId("pig-a"));
    expect(byId("cow-a")).toHaveAttribute("data-face", "up");
    expect(byId("pig-a")).toHaveAttribute("data-face", "up");
    expect(said()).toMatch(/Not a pair this time/);
    expect(said()).not.toMatch(/wrong|incorrect/i);
    await user.click(byId("dog-a")); // ignored during the pause
    expect(byId("dog-a")).toHaveAttribute("data-face", "down");
    act(() => {
      vi.advanceTimersByTime(TURN_BACK_MS + 50);
    });
    expect(byId("cow-a")).toHaveAttribute("data-face", "down");
    expect(byId("pig-a")).toHaveAttribute("data-face", "down");
    await user.click(byId("dog-a"));
    expect(byId("dog-a")).toHaveAttribute("data-face", "up");
  });

  it("after two misses a hidden pair glows and onHint is called once", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onHint = vi.fn();
    render(<Memory activity={activityOf([question()])} onComplete={vi.fn()} onHint={onHint} />);
    expect(document.querySelector("[data-hint=true]")).toBeNull();
    for (const pair of [
      ["cow-a", "pig-a"],
      ["cow-b", "dog-a"],
    ]) {
      await user.click(byId(pair[0]!));
      await user.click(byId(pair[1]!));
      act(() => {
        vi.advanceTimersByTime(TURN_BACK_MS + 50);
      });
    }
    expect(onHint).toHaveBeenCalledTimes(1);
    const glowing = [...document.querySelectorAll("[data-hint=true]")];
    expect(glowing).toHaveLength(2);
    // The two glowing cards are a real pair.
    const names = glowing.map((g) => {
      const i = cardEls().indexOf(g as HTMLElement);
      return positions()[i]!.replace(/-[ab]$/, "");
    });
    expect(new Set(names).size).toBe(1);
  });

  it("completes once, when every pair is found, with the misses", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onComplete = vi.fn();
    render(<Memory activity={activityOf([question()])} onComplete={onComplete} onHint={vi.fn()} />);
    await user.click(byId("cow-a"));
    await user.click(byId("pig-a")); // one miss
    act(() => {
      vi.advanceTimersByTime(TURN_BACK_MS + 50);
    });
    for (const n of animals) {
      await user.click(byId(`${n}-a`));
      await user.click(byId(`${n}-b`));
    }
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ misses: 1 });
  });

  it("is playable from the keyboard: Tab to a card, Enter, Tab on, Space", async () => {
    const user = userEvent.setup();
    render(<Memory activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    byId("pig-a").focus();
    await user.keyboard("{Enter}");
    byId("pig-b").focus();
    await user.keyboard(" ");
    expect(byId("pig-a")).toHaveAttribute("data-matched", "true");
  });

  it("two taps on the same card in one frame turn it once and never match it with itself", () => {
    render(<Memory activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />);
    act(() => {
      byId("cow-a").click();
      byId("cow-a").click();
    });
    expect(document.querySelectorAll("[data-matched]")).toHaveLength(0);
    expect(byId("cow-a")).toHaveAttribute("data-face", "up");
  });

  it("does not leave a timer running after it unmounts", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { unmount } = render(
      <Memory activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    await user.click(byId("cow-a"));
    await user.click(byId("pig-a"));
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["full", "calm", "off"] as MotionLevel[])("plays at motion level %s", async (l) => {
    level = l;
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(
      <Memory
        activity={activityOf([question(["a", "b"])])}
        onComplete={onComplete}
        onHint={vi.fn()}
      />,
    );
    const q = question(["a", "b"]);
    for (const n of ["a", "b"]) {
      await user.click(byId(`${n}-a`, q));
      await user.click(byId(`${n}-b`, q));
    }
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("skips a question it cannot play", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(
      <Memory
        activity={activityOf([{ ...question(), options: [] }])}
        onComplete={onComplete}
        onHint={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
  });

  it("has no accessibility violations: face down, one turned, and matched", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Memory activity={activityOf([question()])} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    await expectNoA11yViolations(container);
    await user.click(byId("cow-a"));
    await expectNoA11yViolations(container);
    await user.click(byId("cow-b"));
    await expectNoA11yViolations(container);
  });
});

describe("every seeded memory game through the real registry", () => {
  const all = SEED_CONTENT.categories.flatMap((c) =>
    c.lessons.flatMap((l) =>
      l.activities
        .filter((a) => a.type === "MEMORY")
        .map((a) => ({ name: `${c.slug} / ${l.slug}`, activity: a })),
    ),
  );

  it("has memory games", () => {
    expect(all.length).toBeGreaterThan(0);
  });

  it.each(all.map((a) => [a.name, a.activity] as const))(
    "%s: valid cards, every card face has its name, and it can be completed",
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
      for (const q of questions) expect(cardsOf(q)).not.toBeNull();
      const onComplete = vi.fn();
      render(
        <Memory
          activity={{ ...activityOf(questions), config: seeded.config ?? {} }}
          onComplete={onComplete}
          onHint={vi.fn()}
        />,
      );
      for (const q of questions) {
        const groups = [...new Set(q.options.map((o) => o.matchGroup!))];
        for (const g of groups) {
          const pair = q.options.filter((o) => o.matchGroup === g);
          const els = cardEls();
          const at = (id: string) =>
            seededShuffle(q.options, 0.3 * 2 ** 31).findIndex((o) => o.id === id);
          await user.click(els[at(pair[0]!.id)]!);
          expect(els[at(pair[0]!.id)]).toHaveAccessibleName(pair[0]!.label!);
          await user.click(els[at(pair[1]!.id)]!);
        }
      }
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
    },
  );
});

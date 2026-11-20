import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoA11yViolations } from "@/test-utils/axe";

import { SEED_CONTENT } from "../../../../../../prisma/seed-data";
import type { ActivityData, ActivityQuestion } from "../contract";
import { RENDERERS } from "../renderers";
import { isPlayable, seededShuffle } from "./ChoiceRenderer";

const play = vi.fn((_arg?: { text?: string }) =>
  Promise.resolve({ kind: "speech", ended: Promise.resolve() }),
);
vi.mock("@/hooks/useAudio", () => ({
  useAudio: () => ({ play, muted: false, setMuted: vi.fn() }),
}));
vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level: "full", reduced: false }),
}));

const Choice = RENDERERS.PICTURE_RECOGNITION!;

beforeEach(() => {
  play.mockClear();
  vi.spyOn(Math, "random").mockReturnValue(0.25);
});
afterEach(() => vi.restoreAllMocks());

const question = (id: string, words: string[], right: string): ActivityQuestion => ({
  id,
  prompt: `Which one is the ${right}?`,
  mediaKey: null,
  audioKey: null,
  options: words.map((w, i) => ({
    id: `${id}-${i}`,
    label: w,
    mediaKey: null,
    audioKey: null,
    isCorrect: w === right,
    matchGroup: null,
  })),
});
const activityOf = (
  questions: ActivityQuestion[],
  config: Record<string, unknown> = { shuffleOptions: true },
  type: ActivityData["type"] = "PICTURE_RECOGNITION",
): ActivityData => ({
  id: "a",
  lessonId: "l",
  type,
  title: "Find it",
  instruction: null,
  audioKey: null,
  config,
  questions,
});
const two = [
  question("q1", ["cow", "pig", "sheep"], "cow"),
  question("q2", ["dog", "cat", "bird"], "cat"),
];
const names = () =>
  screen
    .getAllByRole("button")
    .map((b) => b.textContent?.trim())
    .filter((t) => t && !/Hear/.test(t));

describe("seeded shuffling", () => {
  it("is the same for the same seed, differs for others, and keeps every item", () => {
    const items = [1, 2, 3, 4];
    expect(seededShuffle(items, 7)).toEqual(seededShuffle(items, 7));
    const orders = new Set(Array.from({ length: 30 }, (_, s) => seededShuffle(items, s).join()));
    expect(orders.size).toBeGreaterThan(5);
    expect([...seededShuffle(items, 3)].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4]);
  });

  it("knows which questions are playable", () => {
    expect(isPlayable(two[0]!)).toBe(true);
    expect(isPlayable({ ...two[0]!, options: two[0]!.options.slice(0, 1) })).toBe(false);
    expect(
      isPlayable({
        ...two[0]!,
        options: two[0]!.options.map((o) => ({ ...o, isCorrect: true })),
      }),
    ).toBe(false);
  });
});

describe("the choice renderer", () => {
  it("shows the question, a way to hear it again, and every option as a named button", () => {
    render(<Choice activity={activityOf(two)} onComplete={vi.fn()} onHint={vi.fn()} />);
    expect(screen.getByText("Which one is the cow?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hear the question" })).toBeInTheDocument();
    expect([...names()].sort()).toEqual(["cow", "pig", "sheep"]);
  });

  it("hearing the question speaks it, and nothing is spoken by itself", async () => {
    const user = userEvent.setup();
    render(<Choice activity={activityOf(two)} onComplete={vi.fn()} onHint={vi.fn()} />);
    expect(play).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Hear the question" }));
    expect(play).toHaveBeenCalledWith(expect.objectContaining({ text: "Which one is the cow?" }));
  });

  it("keeps the same order for a play, and a stubbed random gives a known order", async () => {
    const user = userEvent.setup();
    render(<Choice activity={activityOf(two)} onComplete={vi.fn()} onHint={vi.fn()} />);
    const first = names();
    await user.click(screen.getByRole("button", { name: "pig" }));
    expect(names()).toEqual(first);
    const again = render(
      <Choice activity={activityOf(two)} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    expect(names().slice(0, 3)).toEqual(first);
    again.unmount();
  });

  it("does not shuffle when the activity says not to", () => {
    render(
      <Choice
        activity={activityOf(two, { shuffleOptions: false })}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    expect(names()).toEqual(["cow", "pig", "sheep"]);
  });

  it("the right choice moves to the next question, and the last completes once with the misses", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(<Choice activity={activityOf(two)} onComplete={onComplete} onHint={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "cow" }));
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Question 2 of 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "dog" })); // not the right one
    await user.click(screen.getByRole("button", { name: "cat" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ misses: 1 });
  });

  it("a wrong choice gives gentle words and no negative language, and the option stays usable", async () => {
    const user = userEvent.setup();
    render(<Choice activity={activityOf(two)} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "pig" }));
    const status = document.querySelector("[data-feedback=retry]");
    expect(status?.textContent).toBeTruthy();
    expect(status?.textContent).not.toMatch(/wrong|incorrect|fail|sorry/i);
    expect(screen.getByRole("button", { name: "pig" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "pig" })).toHaveAttribute("data-tried", "true");
  });

  it("after two misses the right option glows and onHint is called once; after three it stays shown", async () => {
    const user = userEvent.setup();
    const onHint = vi.fn();
    render(<Choice activity={activityOf(two)} onComplete={vi.fn()} onHint={onHint} />);
    await user.click(screen.getByRole("button", { name: "pig" }));
    expect(document.querySelector("[data-hint=true]")).toBeNull();
    await user.click(screen.getByRole("button", { name: "sheep" }));
    expect(screen.getByRole("button", { name: "cow" })).toHaveAttribute("data-hint", "true");
    expect(onHint).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "pig" }));
    expect(document.querySelector("[data-feedback=reveal]")).not.toBeNull();
    expect(screen.getByRole("button", { name: "cow" })).toHaveAttribute("data-hint", "true");
    expect(onHint).toHaveBeenCalledTimes(1);
  });

  it("the hint and counts start fresh on the next question", async () => {
    const user = userEvent.setup();
    render(<Choice activity={activityOf(two)} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "pig" }));
    await user.click(screen.getByRole("button", { name: "sheep" }));
    await user.click(screen.getByRole("button", { name: "cow" }));
    expect(document.querySelector("[data-hint=true]")).toBeNull();
    expect(document.querySelector("[data-feedback=idle]")).not.toBeNull();
  });

  it("options are one tab stop with the arrow keys moving between them, and Enter chooses", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(
      <Choice
        activity={activityOf([two[0]!], { shuffleOptions: false })}
        onComplete={onComplete}
        onHint={vi.fn()}
      />,
    );
    const options = ["cow", "pig", "sheep"].map((n) => screen.getByRole("button", { name: n }));
    expect(options.map((o) => o.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
    options[0]!.focus();
    await user.keyboard("{ArrowRight}");
    expect(options[1]).toHaveFocus();
    expect(options.map((o) => o.getAttribute("tabindex"))).toEqual(["-1", "0", "-1"]);
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(options[2]).toHaveFocus(); // wraps round
    await user.keyboard("{ArrowRight}");
    expect(options[0]).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
  });

  it("skips a question it cannot play instead of blocking the child", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    const broken = { ...two[0]!, options: [] };
    render(<Choice activity={activityOf([broken])} onComplete={onComplete} onHint={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
  });

  it("two taps in one frame cannot complete twice", async () => {
    const onComplete = vi.fn();
    render(
      <Choice
        activity={activityOf([two[0]!], { shuffleOptions: false })}
        onComplete={onComplete}
        onHint={vi.fn()}
      />,
    );
    act(() => {
      const cow = screen.getByRole("button", { name: "cow" });
      cow.click();
      cow.click();
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("has no accessibility violations, plain and after a miss", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Choice activity={activityOf(two)} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    await expectNoA11yViolations(container);
    await user.click(screen.getByRole("button", { name: "pig" }));
    await expectNoA11yViolations(container);
  });
});

describe("every seeded multiple-choice and picture-recognition activity", () => {
  const all = SEED_CONTENT.categories.flatMap((c) =>
    c.lessons.flatMap((l) =>
      l.activities
        .filter((a) => a.type === "PICTURE_RECOGNITION" || a.type === "MULTIPLE_CHOICE")
        .map((a) => ({ name: `${c.slug} / ${l.slug} / ${a.title}`, activity: a })),
    ),
  );

  it("covers a good number of activities", () => {
    expect(all.length).toBeGreaterThan(15);
  });

  it.each(all.map((a) => [a.name, a.activity] as const))(
    "%s: every question is playable and the activity completes with no misses",
    async (_name, seeded) => {
      const user = userEvent.setup();
      const data: ActivityData = {
        id: "a",
        lessonId: "l",
        type: seeded.type,
        title: seeded.title,
        instruction: null,
        audioKey: null,
        config: seeded.config ?? {},
        questions: seeded.questions.map((q, i) => ({
          id: `q${i}`,
          prompt: q.prompt ?? null,
          mediaKey: q.mediaKey ?? null,
          audioKey: null,
          options: (q.options ?? []).map((o, k) => ({
            id: `q${i}o${k}`,
            label: o.label ?? null,
            mediaKey: o.mediaKey ?? null,
            audioKey: null,
            isCorrect: o.isCorrect ?? false,
            matchGroup: null,
          })),
        })),
      };
      for (const q of data.questions) expect(isPlayable(q)).toBe(true);
      const onComplete = vi.fn();
      const Renderer = RENDERERS[seeded.type]!;
      render(<Renderer activity={data} onComplete={onComplete} onHint={vi.fn()} />);
      for (const q of data.questions) {
        const right = q.options.find((o) => o.isCorrect)!;
        expect(screen.getByText(q.prompt!)).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: right.label! }));
      }
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
    },
  );
});

import { NUMBER_WORDS } from "@littlesteps/shared";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MotionLevel } from "@/lib/motion-level";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { SEED_CONTENT } from "../../../../../../prisma/seed-data";
import type { ActivityData, ActivityQuestion } from "../contract";
import { CountingRenderer } from "./CountingRenderer";
import { countOf } from "./CountingRenderer";
import { Flashcards } from "./Flashcards";
import { NumberCard, numberOf } from "./NumberCard";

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

const Counting = CountingRenderer;

const countingQuestion = (n: number, id = "q"): ActivityQuestion => ({
  id,
  prompt: "How many stars?",
  mediaKey: "numbers.star",
  audioKey: null,
  options: [n - 1 || n + 2, n, n + 1].map((v, i) => ({
    id: `${id}o${i}`,
    label: String(v),
    isCorrect: v === n,
    mediaKey: null,
    audioKey: null,
    matchGroup: null,
  })),
});
const activityOf = (questions: ActivityQuestion[]): ActivityData => ({
  id: "a",
  lessonId: "l",
  type: "COUNTING",
  title: "Count",
  instruction: null,
  audioKey: null,
  config: {},
  questions,
});

beforeEach(() => {
  level = "full";
  play.mockClear();
});

describe("the counting renderer", () => {
  it("counts out loud in order and shows the number on each object", async () => {
    const user = userEvent.setup();
    render(
      <Counting
        activity={activityOf([countingQuestion(3)])}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    const objects = screen.getAllByRole("button", { name: /^star \d$/ });
    expect(objects).toHaveLength(3);
    await user.click(objects[1]!);
    await user.click(objects[0]!);
    expect(play.mock.calls.map((c) => c[0]?.text)).toEqual(["one", "two"]);
    expect(screen.getByRole("button", { name: "star 2, counted as 1" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("does not count an object twice", async () => {
    const user = userEvent.setup();
    render(
      <Counting
        activity={activityOf([countingQuestion(3)])}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    const first = screen.getAllByRole("button", { name: /^star \d/ })[0]!;
    await user.click(first);
    await user.click(first);
    await user.click(first);
    expect(play).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Which number is it?")).not.toBeInTheDocument();
  });

  it("asks for the number only after everything is counted, and shows the total", async () => {
    const user = userEvent.setup();
    render(
      <Counting
        activity={activityOf([countingQuestion(2)])}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    expect(screen.queryByText("Which number is it?")).not.toBeInTheDocument();
    for (const b of screen.getAllByRole("button", { name: /^star \d/ })) await user.click(b);
    expect(screen.getByText("That is 2!")).toBeInTheDocument();
    expect(screen.getByText("Which number is it?")).toBeInTheDocument();
  });

  it("Enter and Space count an object", async () => {
    const user = userEvent.setup();
    render(
      <Counting
        activity={activityOf([countingQuestion(2)])}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    const [a, b] = screen.getAllByRole("button", { name: /^star \d/ });
    a!.focus();
    await user.keyboard("{Enter}");
    b!.focus();
    await user.keyboard(" ");
    expect(screen.getByText("That is 2!")).toBeInTheDocument();
  });

  it("completes with the number of wrong tries, only after the last question, once", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    const onHint = vi.fn();
    render(
      <Counting
        activity={activityOf([countingQuestion(2, "a"), countingQuestion(3, "b")])}
        onComplete={onComplete}
        onHint={onHint}
      />,
    );
    for (const b of screen.getAllByRole("button", { name: /^star \d/ })) await user.click(b);
    await user.click(screen.getByRole("button", { name: "3" })); // wrong
    expect(document.querySelector("[data-feedback=retry]")?.textContent).toMatch(/[a-z]/i);
    await user.click(screen.getByRole("button", { name: "2" })); // right
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Question 2 of 2")).toBeInTheDocument();
    for (const b of screen.getAllByRole("button", { name: /^star \d/ })) await user.click(b);
    await user.click(screen.getByRole("button", { name: "3" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ misses: 1 });
    expect(onHint).not.toHaveBeenCalled();
  });

  it("after two wrong choices it reports a hint once and marks the right number", async () => {
    const user = userEvent.setup();
    const onHint = vi.fn();
    render(
      <Counting
        activity={activityOf([countingQuestion(2)])}
        onComplete={vi.fn()}
        onHint={onHint}
      />,
    );
    for (const b of screen.getAllByRole("button", { name: /^star \d/ })) await user.click(b);
    await user.click(screen.getByRole("button", { name: "3" }));
    await user.click(screen.getByRole("button", { name: "3" }));
    await user.click(screen.getByRole("button", { name: "3" }));
    expect(onHint).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "2" })).toHaveAttribute("data-hint", "true");
  });

  it("never blocks the child on a question it cannot count", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    const bad = { ...countingQuestion(2), options: [] };
    render(<Counting activity={activityOf([bad])} onComplete={onComplete} onHint={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
  });

  it.each(["full", "calm", "off"] as MotionLevel[])("works at motion level %s", async (l) => {
    level = l;
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(
      <Counting
        activity={activityOf([countingQuestion(2)])}
        onComplete={onComplete}
        onHint={vi.fn()}
      />,
    );
    for (const b of screen.getAllByRole("button", { name: /^star \d/ })) await user.click(b);
    await user.click(screen.getByRole("button", { name: "2" }));
    expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
  });

  it("has no accessibility violations while counting and while choosing", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Counting
        activity={activityOf([countingQuestion(2)])}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    await expectNoA11yViolations(container);
    for (const b of screen.getAllByRole("button", { name: /^star \d/ })) await user.click(b);
    await expectNoA11yViolations(container);
  });
});

describe("the number card", () => {
  const card = (n: number): ActivityQuestion => ({
    id: "q",
    prompt: `${n} is ${NUMBER_WORDS[n - 1]}`,
    mediaKey: "numbers.apple",
    audioKey: null,
    options: [],
  });

  it.each(Array.from({ length: 20 }, (_, i) => i + 1))(
    "shows %i as numeral, word and that many objects",
    (n) => {
      const { container } = render(
        <NumberCard
          question={card(n)}
          picture={{ emoji: "🍎", label: "apple" }}
          position={0}
          total={1}
        />,
      );
      expect(
        screen.getByRole("button", { name: `Number ${n}: hear its name` }),
      ).toBeInTheDocument();
      expect(screen.getByText(`${n} is ${NUMBER_WORDS[n - 1]}`)).toBeInTheDocument();
      expect(container.querySelector("[data-group]")?.children).toHaveLength(n);
    },
  );

  it("says the number's word when the numeral is tapped, and never on its own", async () => {
    const user = userEvent.setup();
    render(
      <NumberCard
        question={card(7)}
        picture={{ emoji: "🍎", label: "apple" }}
        position={0}
        total={1}
      />,
    );
    expect(play).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Number 7: hear its name" }));
    expect(play).toHaveBeenCalledWith({ text: "seven" });
  });

  it("finds the number from the words, and falls back to the plain card without one", () => {
    expect(numberOf(card(12))).toBe(12);
    expect(numberOf({ ...card(1), prompt: "21 is lots" })).toBeNull();
    expect(numberOf({ ...card(1), prompt: "hello" })).toBeNull();
    render(
      <NumberCard
        question={{ ...card(1), prompt: "hello" }}
        picture={{ emoji: "🍎", label: "apple" }}
        position={0}
        total={1}
      />,
    );
    expect(screen.queryByRole("button", { name: /hear its name/ })).not.toBeInTheDocument();
    expect(screen.getByText("hello")).toBeInTheDocument();
  });
});

describe("the real numbers content through the real registry", () => {
  const numbers = SEED_CONTENT.categories.find((c) => c.slug === "numbers");
  const toData = (a: {
    type: string;
    questions: {
      prompt?: string;
      mediaKey?: string;
      options?: { label?: string; isCorrect?: boolean }[];
    }[];
  }): ActivityData => ({
    id: "a",
    lessonId: "l",
    type: a.type as ActivityData["type"],
    title: "t",
    instruction: null,
    audioKey: null,
    config: {},
    questions: a.questions.map((q, i) => ({
      id: `q${i}`,
      prompt: q.prompt ?? null,
      mediaKey: q.mediaKey ?? null,
      audioKey: null,
      options: (q.options ?? []).map((o, k) => ({
        id: `q${i}o${k}`,
        label: o.label ?? "",
        isCorrect: o.isCorrect ?? false,
        mediaKey: null,
        audioKey: null,
        matchGroup: null,
      })),
    })),
  });

  it.each((numbers?.lessons ?? []).map((l) => [l.slug, l] as const))(
    "%s: every flashcard shows the numeral and objects, and every counting question can be counted and completed",
    async (_slug, lesson) => {
      const user = userEvent.setup();
      const flash = lesson.activities.find((a) => a.type === "FLASHCARD")!;
      const { container, unmount } = render(
        <Flashcards activity={toData(flash)} onComplete={vi.fn()} onHint={vi.fn()} />,
      );
      for (let i = 0; i < flash.questions.length; i++) {
        const n = Number(/^(\d+)/.exec(flash.questions[i]!.prompt ?? "")![1]);
        expect(
          screen.getByRole("button", { name: `Number ${n}: hear its name` }),
        ).toBeInTheDocument();
        expect(container.querySelector("[data-group]")?.children).toHaveLength(n);
        if (i < flash.questions.length - 1)
          await user.click(screen.getByRole("button", { name: /Next/ }));
      }
      unmount();

      const counting = lesson.activities.find((a) => a.type === "COUNTING")!;
      const data = toData(counting);
      for (const q of data.questions) expect(countOf(q)).not.toBeNull();
      const onComplete = vi.fn();
      render(<Counting activity={data} onComplete={onComplete} onHint={vi.fn()} />);
      for (const q of data.questions) {
        const n = countOf(q)!;
        const objects = screen
          .getAllByRole("button", { name: /, counted as|^\w+ \d+$/ })
          .filter((b) => b.hasAttribute("aria-pressed"));
        expect(objects).toHaveLength(n);
        for (const o of objects) await user.click(o);
        await user.click(screen.getByRole("button", { name: String(n) }));
      }
      expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
    },
  );
});

describe("the counting renderer under fast taps", () => {
  it("counts every object once even when several are tapped in the same frame", async () => {
    const { act } = await import("@testing-library/react");
    render(
      <Counting
        activity={activityOf([countingQuestion(4)])}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    const objects = screen.getAllByRole("button", { name: /^star \d/ });
    act(() => {
      for (const o of [...objects, ...objects]) o.click();
    });
    expect(play.mock.calls.map((c) => c[0]?.text)).toEqual(["one", "two", "three", "four"]);
    expect(screen.getByText("That is 4!")).toBeInTheDocument();
  });
});

describe("the counting renderer's shared feedback", () => {
  it("shows the answer after three wrong choices, then finishes with three misses", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(
      <Counting
        activity={activityOf([countingQuestion(2)])}
        onComplete={onComplete}
        onHint={vi.fn()}
      />,
    );
    for (const b of screen.getAllByRole("button", { name: /^star \d/ })) await user.click(b);
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole("button", { name: "3" }));
    expect(document.querySelector("[data-feedback=reveal]")).not.toBeNull();
    expect(screen.getByRole("button", { name: "2" })).toHaveAttribute("data-hint", "true");
    await user.click(screen.getByRole("button", { name: "2" }));
    expect(onComplete).toHaveBeenCalledWith({ misses: 3 });
  });
});

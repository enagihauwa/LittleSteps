import { LETTER_NAMES_SPOKEN, MEDIA_ASSETS } from "@littlesteps/shared";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MotionLevel } from "@/lib/motion-level";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { SEED_CONTENT } from "../../../../../../prisma/seed-data";
import type { ActivityData, ActivityQuestion } from "../contract";
import { RENDERERS } from "../renderers";
import { AlphabetCard, letterOf } from "./AlphabetCard";

const play = vi.fn(() => Promise.resolve({ kind: "speech", ended: Promise.resolve() }));
vi.mock("@/hooks/useAudio", () => ({
  useAudio: () => ({ play, muted: false, setMuted: vi.fn() }),
}));
let level: MotionLevel = "full";
vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level, reduced: level !== "full" }),
}));

const question = (
  prompt: string | null,
  mediaKey: string | null,
  audioKey: string | null = null,
): ActivityQuestion => ({
  id: "q",
  prompt,
  mediaKey,
  audioKey,
  options: [],
});
const apple = question("A is for apple", "alphabet.apple");
const picture = { emoji: "🍎", label: "apple" };

beforeEach(() => {
  level = "full";
  play.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("the alphabet card", () => {
  it("shows the capital and small letter together, the object, and the words", () => {
    render(<AlphabetCard question={apple} picture={picture} position={0} total={3} />);
    expect(screen.getByText("Aa")).toBeInTheDocument();
    expect(screen.getByText("🍎")).toBeInTheDocument();
    expect(screen.getByText("A is for apple")).toBeInTheDocument();
  });

  it("uses the early-reader font for the letters", () => {
    render(<AlphabetCard question={apple} picture={picture} position={0} total={3} />);
    expect(screen.getByRole("button", { name: /Letter A/ }).className).toContain("font-letters");
  });

  it("the letters are a named button that says the letter's name only, and only when tapped", async () => {
    const user = userEvent.setup();
    render(<AlphabetCard question={apple} picture={picture} position={0} total={3} />);
    expect(play).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Letter A: hear its name" }));
    expect(play).toHaveBeenCalledWith({ text: "ay" });
  });

  it("lights the letters up for a moment when tapped, then goes back (one change, no flashing)", () => {
    vi.useFakeTimers();
    render(<AlphabetCard question={apple} picture={picture} position={0} total={3} />);
    const letters = screen.getByRole("button", { name: /Letter A/ });
    expect(letters).toHaveAttribute("data-lit", "false");
    act(() => letters.click());
    expect(letters).toHaveAttribute("data-lit", "true");
    expect(letters.className).toContain("bg-sticker-lemon");
    act(() => void vi.advanceTimersByTime(950));
    expect(letters).toHaveAttribute("data-lit", "false");
  });

  it.each<MotionLevel>(["calm", "off"])("still works at the %s motion level", async (value) => {
    level = value;
    const user = userEvent.setup();
    render(<AlphabetCard question={apple} picture={picture} position={0} total={3} />);
    await user.click(screen.getByRole("button", { name: /Letter A/ }));
    expect(play).toHaveBeenCalledWith({ text: "ay" });
  });

  it("falls back to the plain card when the words are not about a letter", () => {
    render(
      <AlphabetCard
        question={question("Hello there", "alphabet.apple")}
        picture={picture}
        position={0}
        total={1}
      />,
    );
    expect(screen.getByText("Hello there")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Letter/ })).toBeNull();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <AlphabetCard question={apple} picture={picture} position={0} total={3} />,
    );
    await expectNoA11yViolations(container);
  });

  it("finds the letter in the words", () => {
    expect(letterOf(apple)).toBe("A");
    expect(letterOf(question("x is for xylophone", null))).toBe("X");
    expect(letterOf(question("Apple", null))).toBeNull();
    expect(letterOf(question(null, null))).toBeNull();
  });
});

describe("how each letter is said", () => {
  it("has a spoken name for all 26 letters, as plain words", () => {
    expect(Object.keys(LETTER_NAMES_SPOKEN).sort()).toEqual("abcdefghijklmnopqrstuvwxyz".split(""));
    for (const name of Object.values(LETTER_NAMES_SPOKEN)) expect(name).toMatch(/^[a-z ]+$/);
  });
});

describe("the real alphabet lessons through the flashcard registry", () => {
  const Flashcards = RENDERERS.FLASHCARD as NonNullable<typeof RENDERERS.FLASHCARD>;
  const alphabet = SEED_CONTENT.categories.find((c) => c.slug === "alphabet");
  const flashcards = (alphabet?.lessons ?? []).flatMap((l) =>
    l.activities.filter((a) => a.type === "FLASHCARD"),
  );

  it("has all 26 letters across the lessons", () => {
    const letters = flashcards.flatMap((a) => a.questions.map((q) => (q.prompt ?? "")[0]));
    expect([...new Set(letters)].sort().join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  });

  it.each(
    (alphabet?.lessons ?? []).map(
      (l) => [l.slug, l.activities.find((a) => a.type === "FLASHCARD")] as const,
    ),
  )(
    "%s: every card shows both cases, the object and the words, says the name then the words, and the lesson completes",
    async (_slug, activity) => {
      const user = userEvent.setup();
      const questions: ActivityQuestion[] = (activity?.questions ?? []).map((q, i) => ({
        id: `q${i}`,
        prompt: q.prompt ?? null,
        mediaKey: q.mediaKey ?? null,
        audioKey: q.audioKey ?? null,
        options: [],
      }));
      const data: ActivityData = {
        id: "a",
        lessonId: "l",
        type: "FLASHCARD",
        title: "t",
        instruction: null,
        audioKey: null,
        config: {},
        questions,
      };
      const onComplete = vi.fn();
      render(<Flashcards activity={data} onComplete={onComplete} onHint={vi.fn()} />);
      for (const [i, q] of questions.entries()) {
        const letter = (q.prompt ?? "")[0] as string;
        expect(screen.getByText(`${letter}${letter.toLowerCase()}`)).toBeInTheDocument();
        expect(screen.getByText(q.prompt as string)).toBeInTheDocument();
        expect(
          screen.getByText(MEDIA_ASSETS[q.mediaKey as string]?.emoji as string),
        ).toBeInTheDocument();
        play.mockClear();
        await user.click(screen.getByRole("button", { name: "Hear it" }));
        expect(play).toHaveBeenCalledWith({
          audioKey: undefined,
          text: `${LETTER_NAMES_SPOKEN[letter.toLowerCase()]}. ${q.prompt}`,
        });
        if (i < questions.length - 1)
          await user.click(screen.getByRole("button", { name: "Next" }));
      }
      await user.click(screen.getByRole("button", { name: "All done" }));
      expect(onComplete).toHaveBeenCalledTimes(1);
    },
  );

  it("other categories keep the plain card (no letter button)", () => {
    const colours = SEED_CONTENT.categories.find((c) => c.slug === "colours-shapes");
    const first = colours?.lessons[0]?.activities.find((a) => a.type === "FLASHCARD")?.questions[0];
    render(
      <Flashcards
        activity={{
          id: "a",
          lessonId: "l",
          type: "FLASHCARD",
          title: "t",
          instruction: null,
          audioKey: null,
          config: {},
          questions: [
            {
              id: "q",
              prompt: first?.prompt ?? null,
              mediaKey: first?.mediaKey ?? null,
              audioKey: null,
              options: [],
            },
          ],
        }}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: /Letter/ })).toBeNull();
    expect(screen.getByText(first?.prompt as string)).toBeInTheDocument();
  });
});

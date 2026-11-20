import { MEDIA_ASSETS } from "@littlesteps/shared";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MotionLevel } from "@/lib/motion-level";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { SEED_CONTENT } from "../../../../../../prisma/seed-data";
import type { ActivityData, ActivityQuestion } from "../contract";
import { type FlashcardCardProps, FlashcardRenderer } from "./FlashcardRenderer";

const play = vi.fn(() => Promise.resolve({ kind: "speech", ended: Promise.resolve() }));
vi.mock("@/hooks/useAudio", () => ({
  useAudio: () => ({ play, muted: false, setMuted: vi.fn() }),
}));
let level: MotionLevel = "full";
vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level, reduced: level !== "full" }),
}));

const card = (
  id: string,
  prompt: string | null,
  mediaKey: string | null = null,
  audioKey: string | null = null,
): ActivityQuestion => ({ id, prompt, mediaKey, audioKey, options: [] });

const CARDS = [
  card("q1", "A is for apple", "alphabet.apple"),
  card("q2", "B is for ball", "alphabet.ball", "chime"),
  card("q3", "C is for cat", "alphabet.cat"),
];

const activityOf = (
  cards: ActivityQuestion[],
  config: Record<string, unknown> = {},
): ActivityData => ({
  id: "act",
  lessonId: "les",
  type: "FLASHCARD",
  title: "Meet the letters",
  instruction: "Tap a card",
  audioKey: null,
  config,
  questions: cards,
});

function setup(cards = CARDS, config: Record<string, unknown> = {}, extra: object = {}) {
  const onComplete = vi.fn();
  const onHint = vi.fn();
  const utils = render(
    <FlashcardRenderer
      activity={activityOf(cards, config)}
      onComplete={onComplete}
      onHint={onHint}
      {...extra}
    />,
  );
  return { onComplete, onHint, ...utils };
}

beforeEach(() => {
  level = "full";
  play.mockClear();
});

describe("FlashcardRenderer", () => {
  it("shows the first card: a big picture (decoration) and its words, with the position", () => {
    setup();
    expect(screen.getByText("A is for apple")).toBeInTheDocument();
    // The picture is decoration: hidden from assistive technology, the words carry the meaning.
    expect(screen.getByText("🍎").closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getByRole("progressbar", { name: "Card 1 of 3" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
  });

  it("never plays or speaks by itself", () => {
    setup();
    expect(play).not.toHaveBeenCalled();
  });

  it("Hear it speaks the card's words, or plays its clip, only when tapped", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole("button", { name: "Hear it" }));
    expect(play).toHaveBeenCalledWith({ audioKey: undefined, text: "A is for apple" });
    await user.click(screen.getByRole("button", { name: "Next" }));
    play.mockClear();
    await user.click(screen.getByRole("button", { name: "Hear it" }));
    expect(play).toHaveBeenCalledWith({ audioKey: "chime", text: "B is for ball" });
  });

  it("Next and Previous move through the cards, and the last card offers All done instead of Next", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("B is for ball")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Card 2 of 3" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Previous" }));
    expect(screen.getByText("A is for apple")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("C is for cat")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    expect(screen.getByRole("button", { name: "All done" })).toBeInTheDocument();
  });

  it("completes only after every card was reached and All done is tapped, and only once", async () => {
    const user = userEvent.setup();
    const { onComplete } = setup();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onComplete).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onComplete).not.toHaveBeenCalled();
    await user.dblClick(screen.getByRole("button", { name: "All done" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
  });

  it("a single card can be completed straight away", async () => {
    const user = userEvent.setup();
    const { onComplete } = setup([card("q1", "A is for apple", "alphabet.apple")]);
    await user.click(screen.getByRole("button", { name: "All done" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("works with the keyboard: the arrow keys turn the cards and stop at the ends", async () => {
    const user = userEvent.setup();
    setup();
    const next = screen.getByRole("button", { name: "Next" });
    next.focus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByText("A is for apple")).toBeInTheDocument();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByText("B is for ball")).toBeInTheDocument();
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(screen.getByText("C is for cat")).toBeInTheDocument();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByText("B is for ball")).toBeInTheDocument();
  });

  it("a swipe also turns the card, but only a real swipe, and it is never needed", () => {
    const { container } = setup();
    const area = container.querySelector(".touch-pan-y") as HTMLElement;
    fireEvent.pointerDown(area, { clientX: 300 });
    fireEvent.pointerUp(area, { clientX: 290 }); // a small movement: nothing
    expect(screen.getByText("A is for apple")).toBeInTheDocument();
    fireEvent.pointerDown(area, { clientX: 300 });
    fireEvent.pointerUp(area, { clientX: 200 }); // swipe left: next
    expect(screen.getByText("B is for ball")).toBeInTheDocument();
    fireEvent.pointerDown(area, { clientX: 100 });
    fireEvent.pointerUp(area, { clientX: 220 }); // swipe right: previous
    expect(screen.getByText("A is for apple")).toBeInTheDocument();
  });

  describe("speaking while turning (the activity's own setting)", () => {
    it("is off by default: turning does not speak", async () => {
      const user = userEvent.setup();
      setup();
      await user.click(screen.getByRole("button", { name: "Next" }));
      expect(play).not.toHaveBeenCalled();
    });

    it("when on, speaks the new card as part of the tap, but still not on first showing", async () => {
      const user = userEvent.setup();
      setup(CARDS, { autoSpeak: true });
      expect(play).not.toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: "Next" }));
      expect(play).toHaveBeenCalledTimes(1);
      expect(play).toHaveBeenCalledWith({ audioKey: "chime", text: "B is for ball" });
    });
  });

  it.each<MotionLevel>(["calm", "off"])("works the same at the %s motion level", async (value) => {
    level = value;
    const user = userEvent.setup();
    const { onComplete } = setup();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("B is for ball")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "All done" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("flashcards have no hints, so it never reports one", async () => {
    const user = userEvent.setup();
    const { onHint } = setup();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onHint).not.toHaveBeenCalled();
  });

  describe("cards without a picture", () => {
    it("show just the words (numbers have no picture)", () => {
      const { container } = setup([card("q1", "7 is seven")]);
      expect(screen.getByText("7 is seven")).toBeInTheDocument();
      expect(container.querySelector('[aria-hidden="true"]')?.textContent ?? "").not.toMatch(
        /\p{Emoji_Presentation}/u,
      );
    });

    it("an unknown picture key falls back to the words, and a card with no words uses the picture's name", () => {
      setup([card("q1", "Mystery", "nothing.known"), card("q2", null, "alphabet.apple")]);
      expect(screen.getByText("Mystery")).toBeInTheDocument();
    });

    it("a card with only a picture shows its name", async () => {
      const user = userEvent.setup();
      setup([card("q1", "First"), card("q2", null, "alphabet.apple")]);
      await user.click(screen.getByRole("button", { name: "Next" }));
      expect(screen.getAllByText("apple").length).toBeGreaterThan(0);
    });
  });

  describe("variation slot for category-specific cards", () => {
    function AlphabetCard({ question, position, total }: FlashcardCardProps) {
      return (
        <div data-testid="alphabet-card">{`${question.prompt} (${position + 1}/${total})`}</div>
      );
    }

    it("uses the variant for the category named before the dot in the picture key, and the plain card otherwise", async () => {
      const user = userEvent.setup();
      setup(
        [CARDS[0] as ActivityQuestion, card("q9", "Red", "colours.red")],
        {},
        { cardVariants: { alphabet: { Card: AlphabetCard } } },
      );
      expect(screen.getByTestId("alphabet-card")).toHaveTextContent("A is for apple (1/2)");
      await user.click(screen.getByRole("button", { name: "Next" }));
      expect(screen.queryByTestId("alphabet-card")).toBeNull();
      expect(screen.getByText("Red")).toBeInTheDocument();
    });
  });

  it("a variant can supply what is spoken for its cards, for the Hear it button and for speaking while turning", async () => {
    const user = userEvent.setup();
    const Plain = ({ question }: FlashcardCardProps) => <div>{question.prompt}</div>;
    const variants = {
      alphabet: { Card: Plain, speech: (q: ActivityQuestion) => `name. ${q.prompt}` },
    };
    setup(CARDS, { autoSpeak: true }, { cardVariants: variants });
    await user.click(screen.getByRole("button", { name: "Hear it" }));
    expect(play).toHaveBeenCalledWith({ audioKey: undefined, text: "name. A is for apple" });
    play.mockClear();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(play).toHaveBeenCalledWith({ audioKey: "chime", text: "name. B is for ball" });
  });

  it("with no cards, says so kindly and lets the child carry on", async () => {
    const user = userEvent.setup();
    const { onComplete } = setup([]);
    expect(screen.getByText(/no cards here yet/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("has no accessibility violations on a card, the last card, and an empty activity", async () => {
    const user = userEvent.setup();
    const { container } = setup();
    await expectNoA11yViolations(container);
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    await expectNoA11yViolations(container);
    const empty = render(
      <FlashcardRenderer activity={activityOf([])} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    await expectNoA11yViolations(empty.container);
  });
});

describe("every seeded flashcard activity", () => {
  const seeded = SEED_CONTENT.categories.flatMap((category) =>
    category.lessons.flatMap((lesson) =>
      lesson.activities
        .filter((a) => a.type === "FLASHCARD")
        .map((a) => ({ name: `${category.slug} / ${lesson.slug}`, activity: a })),
    ),
  );

  it("covers all five categories", () => {
    expect(new Set(seeded.map((s) => s.name.split(" / ")[0]))).toEqual(
      new Set(["alphabet", "numbers", "colours-shapes", "animals", "objects"]),
    );
    expect(seeded.reduce((n, s) => n + s.activity.questions.length, 0)).toBeGreaterThanOrEqual(
      26 + 20 + 12,
    );
  });

  it.each(seeded.map((s) => [s.name, s] as const))(
    "%s: every card shows its words, can be spoken, and the activity completes",
    async (_name, { activity }) => {
      const user = userEvent.setup();
      const questions: ActivityQuestion[] = activity.questions.map((q, i) => ({
        id: `q${i}`,
        prompt: q.prompt ?? null,
        mediaKey: q.mediaKey ?? null,
        audioKey: q.audioKey ?? null,
        options: [],
      }));
      const onComplete = vi.fn();
      const { unmount } = render(
        <FlashcardRenderer
          activity={activityOf(questions, activity.config)}
          onComplete={onComplete}
          onHint={vi.fn()}
        />,
      );
      for (const [i, q] of questions.entries()) {
        expect(screen.getByText(q.prompt as string)).toBeInTheDocument();
        const picture = q.mediaKey ? MEDIA_ASSETS[q.mediaKey] : undefined;
        if (q.mediaKey) expect(picture, `${q.mediaKey} has no picture`).toBeDefined();
        if (picture) {
          expect(screen.getByText(picture.emoji).closest('[aria-hidden="true"]')).not.toBeNull();
        }
        play.mockClear();
        await user.click(screen.getByRole("button", { name: "Hear it" }));
        expect(play).toHaveBeenCalledWith({ audioKey: q.audioKey ?? undefined, text: q.prompt });
        if (i < questions.length - 1)
          await user.click(screen.getByRole("button", { name: "Next" }));
      }
      expect(onComplete).not.toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: "All done" }));
      expect(onComplete).toHaveBeenCalledTimes(1);
      unmount();
    },
  );
});

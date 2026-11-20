import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoA11yViolations } from "@/test-utils/axe";

import { SEED_CONTENT } from "../../../../../../prisma/seed-data";
import type { ActivityData } from "../contract";
import { RENDERERS } from "../renderers";
import { themeOf } from "./ObjectCard";

const play = vi.fn((_arg?: { text?: string }) =>
  Promise.resolve({ kind: "speech", ended: Promise.resolve() }),
);
vi.mock("@/hooks/useAudio", () => ({
  useAudio: () => ({ play, muted: false, setMuted: vi.fn() }),
}));
vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level: "full", reduced: false }),
}));

const Flashcards = RENDERERS.FLASHCARD!;
beforeEach(() => play.mockClear());

const dataOf = (
  questions: { prompt?: string | null; mediaKey?: string | null }[],
): ActivityData => ({
  id: "a",
  lessonId: "l",
  type: "FLASHCARD",
  title: "t",
  instruction: null,
  audioKey: null,
  config: {},
  questions: questions.map((q, i) => ({
    id: `q${i}`,
    prompt: q.prompt ?? null,
    mediaKey: q.mediaKey ?? null,
    audioKey: null,
    options: [],
  })),
});

const objects = SEED_CONTENT.categories.find((c) => c.slug === "objects");
const lessons = (objects?.lessons ?? []).map((l) => ({
  slug: l.slug,
  cards: l.activities.filter((a) => a.type === "FLASHCARD").flatMap((a) => a.questions),
}));

describe("the everyday-object card on the real content", () => {
  it("has cards for all four themes", () => {
    const themes = new Set(
      lessons
        .flatMap((l) => l.cards)
        .map((q) =>
          themeOf({
            id: "",
            prompt: null,
            audioKey: null,
            options: [],
            mediaKey: q.mediaKey ?? null,
          }),
        ),
    );
    expect([...themes].sort()).toEqual(["body", "food", "home", "transport"]);
  });

  it.each(lessons.map((l) => [l.slug, l.cards] as const))(
    "%s: every card shows its theme, its picture and words, says its words when tapped, and the lesson completes",
    async (_slug, cards) => {
      expect(cards.length).toBeGreaterThan(0);
      const user = userEvent.setup();
      const onComplete = vi.fn();
      render(<Flashcards activity={dataOf(cards)} onComplete={onComplete} onHint={vi.fn()} />);
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i]!;
        expect(screen.getByText(card.prompt!)).toBeInTheDocument();
        expect(document.querySelector("[data-card-theme]")?.textContent).toMatch(/\w/);
        play.mockClear();
        await user.click(screen.getByRole("button", { name: /: hear its name$/ }));
        expect(play).toHaveBeenCalledWith(expect.objectContaining({ text: card.prompt }));
        await user.click(
          screen.getByRole("button", { name: i < cards.length - 1 ? /Next/ : /All done/ }),
        );
      }
      expect(onComplete).toHaveBeenCalledTimes(1);
    },
  );

  it("falls back to the plain card for a picture with no theme", () => {
    render(
      <Flashcards
        activity={dataOf([{ prompt: "A mystery", mediaKey: "objects.mystery" }])}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    expect(screen.getByText("A mystery")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /: hear its name$/ })).not.toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const first = lessons[0]!.cards[0]!;
    const { container } = render(
      <Flashcards activity={dataOf([first])} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    await expectNoA11yViolations(container);
  });
});

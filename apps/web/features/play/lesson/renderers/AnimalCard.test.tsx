import { ANIMALS } from "@littlesteps/shared";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MotionLevel } from "@/lib/motion-level";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { SEED_CONTENT } from "../../../../../../prisma/seed-data";
import type { ActivityData } from "../contract";
import { RENDERERS } from "../renderers";
import { animalOf } from "./AnimalCard";

const play = vi.fn((_arg?: { text?: string }) =>
  Promise.resolve({ kind: "speech", ended: Promise.resolve() }),
);
let muted = false;
vi.mock("@/hooks/useAudio", () => ({
  useAudio: () => ({ play, muted, setMuted: vi.fn() }),
}));
let level: MotionLevel = "full";
vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level, reduced: level !== "full" }),
}));

const Flashcards = RENDERERS.FLASHCARD!;
beforeEach(() => {
  play.mockClear();
  muted = false;
  level = "full";
});

const dataOf = (questions: { prompt: string; mediaKey: string }[]): ActivityData => ({
  id: "a",
  lessonId: "l",
  type: "FLASHCARD",
  title: "t",
  instruction: null,
  audioKey: null,
  config: {},
  questions: questions.map((q, i) => ({ id: `q${i}`, ...q, audioKey: null, options: [] })),
});
const cow = dataOf([{ prompt: 'Cow says "Moo"', mediaKey: "animals.cow" }]);
const wiggle = (c: HTMLElement) => c.querySelector('[data-wiggle="true"]');

describe("the animal card", () => {
  it("shows the name, the written sound and the animal", () => {
    render(<Flashcards activity={cow} onComplete={vi.fn()} onHint={vi.fn()} />);
    expect(screen.getByText('Cow says "Moo"')).toBeInTheDocument();
    expect(screen.getByText("Moo!")).toBeInTheDocument();
    expect(screen.getByText("🐄")).toBeInTheDocument();
  });

  it("says the sound once per tap, never by itself, and wiggles after the tap", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Flashcards activity={cow} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    expect(play).not.toHaveBeenCalled();
    expect(wiggle(container)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Cow: make the sound" }));
    expect(play).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledWith({ text: "Moo" });
    expect(wiggle(container)).not.toBeNull();
  });

  it("still shows the caption, the light and the wiggle when the sound is muted", async () => {
    muted = true;
    const user = userEvent.setup();
    const { container } = render(
      <Flashcards activity={cow} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    const button = screen.getByRole("button", { name: "Cow: make the sound" });
    await user.click(button);
    expect(screen.getByText("Moo!")).toBeInTheDocument();
    expect(button).toHaveAttribute("data-lit", "true");
    expect(wiggle(container)).not.toBeNull();
  });

  it.each(["calm", "off"] as MotionLevel[])("does not wiggle at motion level %s", async (l) => {
    level = l;
    const user = userEvent.setup();
    const { container } = render(
      <Flashcards activity={cow} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    await user.click(screen.getByRole("button", { name: "Cow: make the sound" }));
    expect(wiggle(container)).toBeNull();
    expect(play).toHaveBeenCalledTimes(1);
  });

  it("falls back to the plain card when the words are not in the usual form", () => {
    expect(
      animalOf({ id: "", prompt: "hello", mediaKey: null, audioKey: null, options: [] }),
    ).toBeNull();
    render(
      <Flashcards
        activity={dataOf([{ prompt: "Hello", mediaKey: "animals.cow" }])}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: /make the sound/ })).not.toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <Flashcards activity={cow} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    await expectNoA11yViolations(container);
  });
});

describe("every seeded animal through the real registry", () => {
  const cards = (SEED_CONTENT.categories.find((c) => c.slug === "animals")?.lessons ?? [])
    .flatMap((l) => l.activities.filter((a) => a.type === "FLASHCARD"))
    .flatMap((a) => a.questions);

  it("has a card for each of the animals", () => {
    expect(cards.map((q) => q.mediaKey).sort()).toEqual(ANIMALS.map((a) => a.key).sort());
  });

  it.each(ANIMALS.map((a) => [a.name, a] as const))(
    "%s shows its name and caption and says its sound when tapped",
    async (_n, a) => {
      const user = userEvent.setup();
      const q = cards.find((c) => c.mediaKey === a.key)!;
      const { unmount } = render(
        <Flashcards
          activity={dataOf([{ prompt: q.prompt!, mediaKey: q.mediaKey! }])}
          onComplete={vi.fn()}
          onHint={vi.fn()}
        />,
      );
      expect(screen.getByText(`${a.sound}!`)).toBeInTheDocument();
      expect(screen.getByText(a.emoji)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: /make the sound/ }));
      expect(play).toHaveBeenLastCalledWith({ text: a.sound });
      unmount();
    },
  );
});

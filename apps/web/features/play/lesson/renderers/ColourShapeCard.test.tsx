import { COLOURS, SHAPES } from "@littlesteps/shared";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoA11yViolations } from "@/test-utils/axe";

import { SEED_CONTENT } from "../../../../../../prisma/seed-data";
import type { ActivityData } from "../contract";
import { RENDERERS } from "../renderers";
import { colourOf, shapeOf } from "./ColourShapeCard";
import { SHAPE_PATHS } from "./ShapeIcon";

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

const dataOf = (questions: { prompt?: string; mediaKey?: string }[]): ActivityData => ({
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

describe("shapes", () => {
  it("has a drawing for every shape the content teaches", () => {
    for (const s of SHAPES) expect(Object.keys(SHAPE_PATHS)).toContain(s.name);
  });
});

describe("colour and shape cards through the real registry", () => {
  const cat = (slug: string) => SEED_CONTENT.categories.find((c) => c.slug === slug)!;
  const flashcards = cat("colours-shapes").lessons.flatMap((l) =>
    l.activities.filter((a) => a.type === "FLASHCARD"),
  );

  it("every colour card shows a swatch with a pattern cue, its name in words and an example", async () => {
    const user = userEvent.setup();
    const colours = flashcards
      .flatMap((a) => a.questions)
      .filter((q) =>
        colourOf({
          ...q,
          id: "",
          audioKey: null,
          mediaKey: q.mediaKey ?? null,
          prompt: q.prompt ?? null,
          options: [],
        }),
      );
    expect(colours.length).toBe(COLOURS.length);
    for (const q of colours) {
      const { container, unmount } = render(
        <Flashcards activity={dataOf([q])} onComplete={vi.fn()} onHint={vi.fn()} />,
      );
      const name = q.mediaKey!.split(".")[1]!;
      expect(
        screen.getByRole("button", { name: `Colour ${name}: hear its name` }),
      ).toBeInTheDocument();
      expect(container.querySelector(`[data-swatch="${name}"]`)).not.toBeNull();
      expect(container.querySelector("pattern")).not.toBeNull();
      expect(screen.getByText(q.prompt!)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: `Colour ${name}: hear its name` }));
      expect(play).toHaveBeenLastCalledWith({ text: name });
      unmount();
    }
  });

  it("every colour has its own pattern", () => {
    const patterns = new Set<string | null>();
    for (const c of COLOURS) {
      const { container, unmount } = render(
        <Flashcards
          activity={dataOf([{ prompt: `${c.name}`, mediaKey: c.key }])}
          onComplete={vi.fn()}
          onHint={vi.fn()}
        />,
      );
      patterns.add(container.querySelector("pattern")?.id ?? null);
      unmount();
    }
    expect(patterns.size).toBe(COLOURS.length);
  });

  it("every shape card draws its shape, says its name when tapped, and has words", async () => {
    const user = userEvent.setup();
    for (const s of SHAPES) {
      const { container, unmount } = render(
        <Flashcards
          activity={dataOf([{ prompt: `This is a ${s.name}`, mediaKey: s.key }])}
          onComplete={vi.fn()}
          onHint={vi.fn()}
        />,
      );
      expect(container.querySelector(`[data-shape="${s.name}"]`)).not.toBeNull();
      expect(screen.getByText(`This is a ${s.name}`)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: `Shape ${s.name}: hear its name` }));
      expect(play).toHaveBeenLastCalledWith({ text: s.name });
      unmount();
    }
  });

  it("the seeded shape lesson has a card for every shape", () => {
    const keys = flashcards.flatMap((a) => a.questions.map((q) => q.mediaKey));
    for (const s of SHAPES) expect(keys).toContain(s.key);
    expect(
      shapeOf({ id: "", prompt: "", audioKey: null, options: [], mediaKey: "shapes.nope" }),
    ).toBeNull();
  });

  it("an unknown picture key falls back to the plain card", () => {
    render(
      <Flashcards
        activity={dataOf([{ prompt: "Mystery", mediaKey: "colours.nope" }])}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    expect(screen.getByText("Mystery")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /hear its name/ })).not.toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <Flashcards
        activity={dataOf([{ prompt: "Red: an apple is red", mediaKey: "colours.red" }])}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    await expectNoA11yViolations(container);
    const shape = render(
      <Flashcards
        activity={dataOf([{ prompt: "This is a star", mediaKey: "shapes.star" }])}
        onComplete={vi.fn()}
        onHint={vi.fn()}
      />,
    );
    await expectNoA11yViolations(shape.container);
  });
});

import { ACTIVITY_TYPES, validateContent } from "@littlesteps/shared";
import { render, screen, waitFor } from "@testing-library/react";
import { Suspense } from "react";
import { describe, expect, it, vi } from "vitest";

import { SEED_CONTENT } from "../../../../../prisma/seed-data";
import type { ActivityData } from "./contract";
import { RENDERERS } from "./renderers";

vi.mock("@/hooks/useAudio", () => ({
  useAudio: () => ({
    play: () => Promise.resolve({ kind: "speech", ended: Promise.resolve() }),
    muted: false,
    setMuted: vi.fn(),
  }),
}));
vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level: "full", reduced: false }),
}));

type SeedActivity =
  (typeof SEED_CONTENT.categories)[number]["lessons"][number]["activities"][number];

const lessons = SEED_CONTENT.categories.flatMap((c) =>
  c.lessons.map((lesson) => ({ category: c.slug, lesson })),
);
const activities = lessons.flatMap(({ category, lesson }) =>
  lesson.activities.map((activity) => ({
    name: `${category} / ${lesson.slug} / ${activity.title}`,
    activity,
  })),
);

/** An activity as the API would serve it, built from the seed data. */
function served(seeded: SeedActivity, index: number): ActivityData {
  return {
    id: `a${index}`,
    lessonId: "l",
    type: seeded.type,
    title: seeded.title,
    instruction: seeded.instruction ?? null,
    audioKey: null,
    config: (seeded.config ?? {}) as Record<string, unknown>,
    questions: seeded.questions.map((q, i) => ({
      id: `a${index}q${i}`,
      prompt: q.prompt ?? null,
      mediaKey: q.mediaKey ?? null,
      audioKey: null,
      options: (q.options ?? []).map((o, k) => ({
        id: `a${index}q${i}o${k}`,
        label: o.label ?? null,
        mediaKey: o.mediaKey ?? null,
        audioKey: null,
        isCorrect: o.isCorrect ?? false,
        matchGroup: o.matchGroup ?? null,
      })),
    })),
  };
}

describe("the seeded content and the renderers (the integration pass)", () => {
  it("the content is valid", () => {
    expect(validateContent(SEED_CONTENT)).toEqual([]);
  });

  it("has the expected amount of content (change these numbers on purpose, with the content guide)", () => {
    const count = (pick: (a: SeedActivity) => number) =>
      activities.reduce((total, { activity }) => total + pick(activity), 0);
    expect({
      categories: SEED_CONTENT.categories.length,
      lessons: lessons.length,
      activities: activities.length,
      questions: count((a) => a.questions.length),
      options: count((a) => a.questions.reduce((n, q) => n + (q.options?.length ?? 0), 0)),
    }).toEqual({ categories: 5, lessons: 24, activities: 84, questions: 267, options: 592 });
  });

  it("the app has a renderer for every activity type, and the seeds use only those", () => {
    expect(Object.keys(RENDERERS).sort()).toEqual([...ACTIVITY_TYPES].sort());
    for (const { activity } of activities) expect(RENDERERS[activity.type]).toBeDefined();
  });

  it("every type is used by the seeded content at least once (no renderer without content)", () => {
    const used = new Set(activities.map((a) => a.activity.type));
    expect([...used].sort()).toEqual([...ACTIVITY_TYPES].sort());
  });

  it.each(lessons.map(({ category, lesson }) => [`${category} / ${lesson.slug}`, lesson] as const))(
    "%s has at least one flashcard and at least one game",
    (_name, lesson) => {
      const types = lesson.activities.map((a) => a.type);
      expect(types).toContain("FLASHCARD");
      expect(types.some((t) => t !== "FLASHCARD")).toBe(true);
    },
  );

  it("memory games are in animals, puzzles and sorting in objects and colours, matching in every category", () => {
    const where = (type: string) =>
      new Set(
        lessons
          .filter(({ lesson }) => lesson.activities.some((a) => a.type === type))
          .map((l) => l.category),
      );
    expect(where("MEMORY").has("animals")).toBe(true);
    expect(where("PUZZLE").has("objects")).toBe(true);
    expect(where("SORTING").has("objects")).toBe(true);
    expect(where("SORTING").has("colours-shapes")).toBe(true);
    for (const c of ["alphabet", "numbers", "colours-shapes", "animals", "objects"]) {
      expect(where("MATCHING").has(c)).toBe(true);
    }
  });

  it.each(activities.map((a, i) => [a.name, a.activity, i] as const))(
    "%s renders through the registry with real content and no placeholder",
    async (_name, seeded, index) => {
      const Renderer = RENDERERS[seeded.type]!;
      const { container } = render(
        <Suspense fallback={null}>
          <Renderer activity={served(seeded, index)} onComplete={vi.fn()} onHint={vi.fn()} />
        </Suspense>,
      );
      // The game's code is loaded when first needed, which can be slow the first time.
      await waitFor(() => expect(container.textContent).not.toBe(""), { timeout: 20_000 });
      expect(container.textContent?.trim().length).toBeGreaterThan(3);
      expect(screen.queryByText(/coming soon|let us skip|nothing to/i)).not.toBeInTheDocument();
      expect(container.querySelectorAll("button").length).toBeGreaterThan(0);
    },
    30_000,
  );
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoA11yViolations } from "@/test-utils/axe";

import { SEED_CONTENT } from "../../../../../../prisma/seed-data";
import type { ActivityData } from "../contract";
import {
  gridFor,
  isPieceCount,
  PIECE_COUNTS,
  pieceBox,
  type PieceCount,
  positionName,
} from "./puzzleGeometry";
import { PuzzleRenderer } from "./PuzzleRenderer";

const play = vi.fn((_arg?: { text?: string }) =>
  Promise.resolve({ kind: "speech", ended: Promise.resolve() }),
);
vi.mock("@/hooks/useAudio", () => ({
  useAudio: () => ({ play, muted: false, setMuted: vi.fn() }),
}));
vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level: "full", reduced: false }),
}));

const Puzzle = PuzzleRenderer;
beforeEach(() => {
  play.mockClear();
  vi.spyOn(Math, "random").mockReturnValue(0.3);
});

describe("puzzle geometry", () => {
  it("cuts 2, 4, 6 and 9 pieces into the expected grids", () => {
    expect(gridFor(2)).toEqual({ cols: 2, rows: 1 });
    expect(gridFor(4)).toEqual({ cols: 2, rows: 2 });
    expect(gridFor(6)).toEqual({ cols: 3, rows: 2 });
    expect(gridFor(9)).toEqual({ cols: 3, rows: 3 });
  });

  it.each(PIECE_COUNTS)(
    "%i pieces tile the whole picture exactly, with no gaps or overlaps",
    (n) => {
      const size = 216;
      const { cols, rows } = gridFor(n);
      let area = 0;
      const seen = new Set<string>();
      for (let i = 0; i < n; i++) {
        const box = pieceBox(i, n, size);
        area += box.width * box.height;
        expect(box.width).toBeCloseTo(size / cols);
        expect(box.height).toBeCloseTo(size / rows);
        // The picture is shifted so exactly this cell shows.
        expect(box.offsetX).toBeCloseTo(-box.col * box.width);
        expect(box.offsetY).toBeCloseTo(-box.row * box.height);
        seen.add(`${box.row},${box.col}`);
        // Every piece is big enough to tap (at least 72 px on the shorter side).
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(72);
      }
      expect(area).toBeCloseTo(size * size);
      expect(seen.size).toBe(n);
    },
  );

  it("names every place differently, in plain words", () => {
    for (const n of PIECE_COUNTS) {
      const names = Array.from({ length: n }, (_, i) => positionName(i, n));
      expect(new Set(names).size).toBe(n);
    }
    expect(positionName(0, 4)).toBe("top left");
    expect(positionName(3, 4)).toBe("bottom right");
    expect(positionName(1, 6)).toBe("top middle");
    expect(positionName(0, 2)).toBe("left");
  });

  it("knows which piece counts are allowed", () => {
    expect([2, 4, 6, 9].every(isPieceCount)).toBe(true);
    expect([0, 1, 3, 5, 8, "4", null].some(isPieceCount)).toBe(false);
  });
});

const activityOf = (pieces: unknown, mediaKey: string | null = "objects.apple"): ActivityData => ({
  id: "a",
  lessonId: "l",
  type: "PUZZLE",
  title: "Puzzle: the apple",
  instruction: null,
  audioKey: null,
  config: { pieces },
  questions: [
    { id: "q", prompt: "Put the apple back together", mediaKey, audioKey: null, options: [] },
  ],
});
const piece = (n: PieceCount, i: number) =>
  screen.getByRole("button", { name: `Piece ${positionName(i, n)}` });
const said = () => document.querySelector("[data-said]")?.textContent;

describe.each([2, 4, 6] as PieceCount[])("a %i-piece puzzle", (n) => {
  it("shows a place and a piece for every part, named by where they go", () => {
    render(<Puzzle activity={activityOf(n)} onComplete={vi.fn()} onHint={vi.fn()} />);
    for (let i = 0; i < n; i++) {
      expect(piece(n, i)).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: `Place for ${positionName(i, n)}` }),
      ).toBeInTheDocument();
    }
  });

  it("can be finished by tapping a piece and then its place, then shows the whole picture", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(<Puzzle activity={activityOf(n)} onComplete={onComplete} onHint={vi.fn()} />);
    for (let i = 0; i < n; i++) {
      await user.click(piece(n, i));
      expect(said()).toBe(`Picked up the ${positionName(i, n)} piece. Now tap where it goes.`);
      await user.click(screen.getByRole("button", { name: `Place for ${positionName(i, n)}` }));
    }
    expect(document.querySelector("[data-complete]")).not.toBeNull();
    expect(document.querySelector("[data-complete]")?.textContent).toContain("You made the apple!");
    expect(onComplete).not.toHaveBeenCalled(); // the child taps All done
    await user.click(screen.getByRole("button", { name: "All done" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
  });

  it("can be finished from the keyboard alone (Tab to a piece, Enter, Tab to a place, Space)", async () => {
    const user = userEvent.setup();
    render(<Puzzle activity={activityOf(n)} onComplete={vi.fn()} onHint={vi.fn()} />);
    for (let i = 0; i < n; i++) {
      piece(n, i).focus();
      await user.keyboard("{Enter}");
      screen.getByRole("button", { name: `Place for ${positionName(i, n)}` }).focus();
      await user.keyboard(" ");
    }
    expect(document.querySelector("[data-complete]")).not.toBeNull();
  });

  it("can also be played the other way round: the place first, then the piece", async () => {
    const user = userEvent.setup();
    render(<Puzzle activity={activityOf(n)} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: `Place for ${positionName(0, n)}` }));
    await user.click(piece(n, 0));
    expect(said()).toBe(
      n === 2 ? "The left piece is in." : `The ${positionName(0, n)} piece is in.`,
    );
  });
});

describe("the puzzle's feedback", () => {
  it("a piece in the wrong place snaps back with gentle words; nothing is lost", async () => {
    const user = userEvent.setup();
    render(<Puzzle activity={activityOf(4)} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(piece(4, 0));
    await user.click(screen.getByRole("button", { name: "Place for bottom right" }));
    expect(said()).toBe("That piece does not go in the bottom right. It goes back.");
    expect(document.querySelector("[data-feedback=retry]")).not.toBeNull();
    expect(piece(4, 0)).toBeInTheDocument(); // still in the tray
    expect(document.querySelector("[data-placed]")).toBeNull();
    expect(said()).not.toMatch(/wrong|incorrect/i);
  });

  it("after two tries the right place glows and onHint is called once; then it can be placed", async () => {
    const user = userEvent.setup();
    const onHint = vi.fn();
    render(<Puzzle activity={activityOf(4)} onComplete={vi.fn()} onHint={onHint} />);
    for (const wrong of ["bottom left", "bottom right"]) {
      await user.click(piece(4, 0));
      await user.click(screen.getByRole("button", { name: `Place for ${wrong}` }));
    }
    expect(onHint).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Place for top left" })).toHaveAttribute(
      "data-hint",
      "true",
    );
    await user.click(piece(4, 0));
    await user.click(screen.getByRole("button", { name: "Place for top left" }));
    expect(document.querySelector("[data-hint=true]")).toBeNull();
    expect(screen.getByRole("button", { name: "top left: piece placed" })).toBeDisabled();
  });

  it("finishes with the number of wrong tries", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(<Puzzle activity={activityOf(2)} onComplete={onComplete} onHint={vi.fn()} />);
    await user.click(piece(2, 0));
    await user.click(screen.getByRole("button", { name: "Place for right" })); // one miss
    for (let i = 0; i < 2; i++) {
      await user.click(piece(2, i));
      await user.click(screen.getByRole("button", { name: `Place for ${positionName(i, 2)}` }));
    }
    await user.click(screen.getByRole("button", { name: "All done" }));
    expect(onComplete).toHaveBeenCalledWith({ misses: 1 });
  });

  it("tapping the picked piece again puts it back", async () => {
    const user = userEvent.setup();
    render(<Puzzle activity={activityOf(4)} onComplete={vi.fn()} onHint={vi.fn()} />);
    await user.click(piece(4, 1));
    await user.click(piece(4, 1));
    expect(piece(4, 1)).toHaveAttribute("aria-pressed", "false");
    expect(said()).toBe("Put back.");
  });

  it("two taps in one frame place a piece once", async () => {
    const { act } = await import("@testing-library/react");
    render(<Puzzle activity={activityOf(2)} onComplete={vi.fn()} onHint={vi.fn()} />);
    act(() => {
      piece(2, 0).click();
      screen.getByRole("button", { name: "Place for left" }).click();
      screen.getByRole("button", { name: "Place for left" }).click();
    });
    expect(document.querySelectorAll("[data-placed]")).toHaveLength(1);
  });
});

describe("unplayable puzzles and accessibility", () => {
  it.each([
    ["no picture", activityOf(4, null)],
    ["a piece count that is not allowed", activityOf(5)],
  ])("%s: skipped kindly instead of blocking the child", async (_label, activity) => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(<Puzzle activity={activity} onComplete={onComplete} onHint={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
  });

  it("has no accessibility violations: at the start, with a piece picked, and when done", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Puzzle activity={activityOf(2)} onComplete={vi.fn()} onHint={vi.fn()} />,
    );
    await expectNoA11yViolations(container);
    await user.click(piece(2, 0));
    await expectNoA11yViolations(container);
    await user.click(screen.getByRole("button", { name: "Place for left" }));
    await user.click(piece(2, 1));
    await user.click(screen.getByRole("button", { name: "Place for right" }));
    await expectNoA11yViolations(container);
  });
});

describe("the seeded puzzles through the real registry", () => {
  const all = SEED_CONTENT.categories.flatMap((c) =>
    c.lessons.flatMap((l) =>
      l.activities
        .filter((a) => a.type === "PUZZLE")
        .map((a) => ({ name: `${c.slug} / ${l.slug} / ${a.title}`, activity: a })),
    ),
  );

  it("has puzzles of 2, 4 and 6 pieces", () => {
    const sizes = all.map((a) => (a.activity.config as { pieces: number }).pieces).sort();
    expect(sizes).toEqual([2, 4, 6]);
  });

  it.each(all.map((a) => [a.name, a.activity] as const))(
    "%s can be finished",
    async (_n, seeded) => {
      const user = userEvent.setup();
      const n = (seeded.config as { pieces: PieceCount }).pieces;
      const q = seeded.questions[0]!;
      const onComplete = vi.fn();
      render(
        <Puzzle
          activity={{
            ...activityOf(n, q.mediaKey ?? null),
            title: seeded.title,
            questions: [
              {
                id: "q",
                prompt: q.prompt ?? null,
                mediaKey: q.mediaKey ?? null,
                audioKey: null,
                options: [],
              },
            ],
          }}
          onComplete={onComplete}
          onHint={vi.fn()}
        />,
      );
      for (let i = 0; i < n; i++) {
        await user.click(piece(n, i));
        await user.click(screen.getByRole("button", { name: `Place for ${positionName(i, n)}` }));
      }
      await user.click(screen.getByRole("button", { name: "All done" }));
      expect(onComplete).toHaveBeenCalledWith({ misses: 0 });
    },
  );
});

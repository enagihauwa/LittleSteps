import { FEEDBACK_PHRASES } from "@littlesteps/shared";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MotionLevel } from "@/lib/motion-level";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { FeedbackOverlay } from "./FeedbackOverlay";
import { answer, highlightsAnswer, initialFeedback, MAX_MISSES } from "./machine";
import { useActivityFeedback } from "./useActivityFeedback";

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

beforeEach(() => {
  play.mockClear();
  level = "full";
});

const inBank = (kind: keyof typeof FEEDBACK_PHRASES, text: string) =>
  (FEEDBACK_PHRASES[kind] as readonly string[]).includes(text);

describe("the feedback state machine", () => {
  it("starts quiet", () => {
    expect(initialFeedback).toMatchObject({ status: "idle", misses: 0, hints: 0, revealed: false });
  });

  it("a right answer first time is a success with no misses and no hint", () => {
    const s = answer(initialFeedback, true, 0.1);
    expect(s).toMatchObject({ status: "success", misses: 0, hints: 0, revealed: false });
    expect(inBank("success", s.message)).toBe(true);
  });

  it("first miss: retry; second: hint (answer glows); third: reveal (answer shown)", () => {
    const one = answer(initialFeedback, false, 0.1);
    expect(one).toMatchObject({ status: "retry", misses: 1, hints: 0, revealed: false });
    expect(highlightsAnswer(one)).toBe(false);
    expect(inBank("retry", one.message)).toBe(true);

    const two = answer(one, false, 0.1);
    expect(two).toMatchObject({ status: "hint", misses: 2, hints: 1, revealed: false });
    expect(highlightsAnswer(two)).toBe(true);
    expect(inBank("hint", two.message)).toBe(true);

    const three = answer(two, false, 0.1);
    expect(three).toMatchObject({ status: "reveal", misses: 3, hints: 1, revealed: true });
    expect(highlightsAnswer(three)).toBe(true);
    expect(inBank("reveal", three.message)).toBe(true);
  });

  it("counts at most three misses, then keeps showing the answer", () => {
    let s = initialFeedback;
    for (let i = 0; i < 10; i++) s = answer(s, false, 0.5);
    expect(s.misses).toBe(MAX_MISSES);
    expect(s.status).toBe("reveal");
    expect(highlightsAnswer(s)).toBe(true);
  });

  it("the right answer after a reveal is a success that remembers it was shown", () => {
    let s = initialFeedback;
    for (let i = 0; i < 3; i++) s = answer(s, false, 0.2);
    s = answer(s, true, 0.2);
    expect(s).toMatchObject({ status: "success", misses: 3, revealed: true });
    expect(highlightsAnswer(s)).toBe(false);
  });

  it("never repeats the same words twice in a row", () => {
    let s = initialFeedback;
    for (let i = 0; i < 12; i++) {
      const next = answer(s, true, 0.3);
      if (i > 0) expect(next.message).not.toBe(s.message);
      s = next;
    }
  });

  it("does not change the state it was given", () => {
    const frozen = Object.freeze({ ...initialFeedback, lastPhrase: Object.freeze({}) });
    expect(() => answer(frozen, false, 0.4)).not.toThrow();
    expect(frozen.misses).toBe(0);
  });
});

function Harness({ onResult }: { onResult?: (r: ReturnType<typeof answer>) => void }) {
  const feedback = useActivityFeedback();
  return (
    <div>
      <button
        onClick={() => {
          const r = feedback.answer(false);
          onResult?.(r);
        }}
      >
        miss
      </button>
      <button
        onClick={() => {
          const r = feedback.answer(true);
          onResult?.(r);
        }}
      >
        hit
      </button>
      <button onClick={() => feedback.reset()}>next</button>
      <span data-testid="glow">{String(feedback.highlightAnswer)}</span>
      <FeedbackOverlay feedback={feedback} />
    </div>
  );
}

describe("the feedback overlay and hook", () => {
  it("says nothing until the child answers", () => {
    render(<Harness />);
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("after two misses the answer glows (the hint), after three it is revealed", async () => {
    const user = userEvent.setup();
    const results: ReturnType<typeof answer>[] = [];
    render(<Harness onResult={(r) => results.push(r)} />);
    await user.click(screen.getByText("miss"));
    expect(screen.getByTestId("glow").textContent).toBe("false");
    expect(document.querySelector("[data-feedback=retry]")).not.toBeNull();
    await user.click(screen.getByText("miss"));
    expect(screen.getByTestId("glow").textContent).toBe("true");
    expect(document.querySelector("[data-feedback=hint]")).not.toBeNull();
    await user.click(screen.getByText("miss"));
    expect(document.querySelector("[data-feedback=reveal]")).not.toBeNull();
    expect(results.map((r) => [r.misses, r.hints, r.revealed])).toEqual([
      [1, 0, false],
      [2, 1, false],
      [3, 1, true],
    ]);
  });

  it("two answers in the same frame both count", async () => {
    const results: ReturnType<typeof answer>[] = [];
    const { act } = await import("@testing-library/react");
    render(<Harness onResult={(r) => results.push(r)} />);
    act(() => {
      screen.getByText("miss").click();
      screen.getByText("miss").click();
    });
    expect(results.map((r) => r.misses)).toEqual([1, 2]);
  });

  it("speaks the words from the tap on a miss, and celebrates on a right answer", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText("miss"));
    expect(play).toHaveBeenCalledTimes(1);
    const spoken = play.mock.calls[0]?.[0]?.text ?? "";
    expect(inBank("retry", spoken)).toBe(true);
    expect(screen.getByRole("status").textContent).toBe(spoken);
    await user.click(screen.getByText("hit"));
    expect(document.querySelector("[data-feedback=success]")).not.toBeNull();
    expect(play).toHaveBeenCalledTimes(2); // the celebration's sound
  });

  it("a new question clears the words, the counts and the glow", async () => {
    const user = userEvent.setup();
    const results: ReturnType<typeof answer>[] = [];
    render(<Harness onResult={(r) => results.push(r)} />);
    await user.click(screen.getByText("miss"));
    await user.click(screen.getByText("miss"));
    await user.click(screen.getByText("next"));
    expect(screen.getByTestId("glow").textContent).toBe("false");
    expect(screen.getByRole("status").textContent).toBe("");
    await user.click(screen.getByText("miss"));
    expect(results.at(-1)?.misses).toBe(1);
  });

  it("never shows negative words or a score", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    for (let i = 0; i < 4; i++) await user.click(screen.getByText("miss"));
    const text = screen.getByRole("status").textContent ?? "";
    expect(text).not.toMatch(/wrong|incorrect|fail|lose|lost|sorry|\d/i);
  });

  it.each(["full", "calm", "off"] as MotionLevel[])(
    "shows the same words at motion level %s",
    async (l) => {
      level = l;
      const user = userEvent.setup();
      render(<Harness />);
      await user.click(screen.getByText("miss"));
      expect(screen.getByRole("status").textContent).toBeTruthy();
    },
  );

  it("has no accessibility violations after a miss and after a right answer", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    await user.click(screen.getByText("miss"));
    await expectNoA11yViolations(container);
    await user.click(screen.getByText("hit"));
    await expectNoA11yViolations(container);
  });
});

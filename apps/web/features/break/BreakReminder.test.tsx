import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as gate from "@/lib/parent-gate";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { BreakReminderProvider, useBreakReminder } from "./BreakReminder";

let minutes: number | null | undefined = 20;
vi.mock("@/features/auth/useParent", () => ({
  useParent: () => ({
    data: minutes === undefined ? undefined : { breakReminderMinutes: minutes },
  }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level: "full", reduced: false }),
}));

const MIN = 60_000;
const CHALLENGE = { question: "What is 7 × 8?", options: [54, 56, 63, 48], answer: 56 };

/** A stand-in for the child's screens: a game, and a button that is a stopping point. */
function Screens({ onResult }: { onResult?: (shown: boolean) => void }) {
  const { atBoundary } = useBreakReminder();
  return (
    <div>
      <button type="button">game</button>
      <button
        type="button"
        onClick={() => {
          const shown = atBoundary();
          onResult?.(shown);
        }}
      >
        finish activity
      </button>
    </div>
  );
}

function setup(onResult?: (shown: boolean) => void) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(
    <BreakReminderProvider>
      <Screens onResult={onResult} />
    </BreakReminderProvider>,
  );
  return user;
}
const playFor = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => {
  minutes = 20;
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date("2026-11-21T10:00:00Z") });
  vi.spyOn(gate, "createChallenge").mockReturnValue(CHALLENGE);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the break reminder", () => {
  it("does nothing before the parent's minutes have passed", async () => {
    const seen: boolean[] = [];
    const user = setup((s) => seen.push(s));
    playFor(19 * MIN);
    await user.click(screen.getByRole("button", { name: "finish activity" }));
    expect(seen).toEqual([false]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("never appears by itself: not even after much longer, until a stopping point", async () => {
    setup();
    playFor(90 * MIN);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "game" })).toBeInTheDocument();
  });

  it("shows the calm rest screen at the next stopping point after the minutes have passed", async () => {
    const seen: boolean[] = [];
    const user = setup((s) => seen.push(s));
    playFor(21 * MIN);
    await user.click(screen.getByRole("button", { name: "finish activity" }));
    expect(seen).toEqual([true]);
    const dialog = screen.getByRole("dialog", { name: "Time for a rest" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog.textContent).toMatch(/Pip is sleepy/);
    expect(dialog.textContent).not.toMatch(/\d|score|stars|wrong|warning|limit|over/i);
  });

  it("blocks the game behind it from touch, keyboard and screen readers", async () => {
    const user = setup();
    playFor(21 * MIN);
    await user.click(screen.getByRole("button", { name: "finish activity" }));
    const behind = screen.getByText("game").closest("[inert]");
    expect(behind).not.toBeNull();
  });

  it("is off when the parent has not set it, or it is still loading", async () => {
    for (const value of [null, undefined, 0]) {
      minutes = value;
      const seen: boolean[] = [];
      const { unmount } = render(
        <BreakReminderProvider>
          <Screens onResult={(s) => seen.push(s)} />
        </BreakReminderProvider>,
      );
      playFor(500 * MIN);
      fireEvent.click(screen.getByRole("button", { name: "finish activity" }));
      expect(seen).toEqual([false]);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      unmount();
    }
  });

  it("does not count time while the page is hidden", async () => {
    const seen: boolean[] = [];
    const user = setup((s) => seen.push(s));
    const visibility = vi.spyOn(document, "visibilityState", "get");
    playFor(10 * MIN);
    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    playFor(60 * MIN); // an hour in another tab
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    playFor(5 * MIN); // 15 minutes of real play in all
    await user.click(screen.getByRole("button", { name: "finish activity" }));
    expect(seen).toEqual([false]);
    playFor(6 * MIN); // now 21
    await user.click(screen.getByRole("button", { name: "finish activity" }));
    expect(seen).toEqual([false, true]);
  });

  describe("carrying on", () => {
    async function openRest() {
      const user = setup();
      playFor(21 * MIN);
      await user.click(screen.getByRole("button", { name: "finish activity" }));
      return user;
    }

    it("only the grown-up gate lets play carry on: the question first, then press and hold", async () => {
      const user = await openRest();
      expect(
        screen.queryByRole("button", { name: "Hold to keep playing" }),
      ).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "I am a grown-up" }));
      await user.click(screen.getByRole("button", { name: "54" })); // wrong
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "56" }));
      expect(screen.getByRole("dialog")).toBeInTheDocument(); // right answer is not enough
      const hold = screen.getByRole("button", { name: "Hold to keep playing" });
      fireEvent.pointerDown(hold);
      act(() => void vi.advanceTimersByTime(gate.GATE_HOLD_MS + 50));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "game" }).closest("[inert]")).toBeNull();
    });

    it("tapping around the rest screen does not close it", async () => {
      const user = await openRest();
      await user.keyboard("{Escape}");
      await user.click(screen.getByRole("dialog"));
      expect(screen.getByRole("dialog", { name: "Time for a rest" })).toBeInTheDocument();
    });

    it("after carrying on the time starts again: the next reminder is a full period later", async () => {
      const seen: boolean[] = [];
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(
        <BreakReminderProvider>
          <Screens onResult={(s) => seen.push(s)} />
        </BreakReminderProvider>,
      );
      playFor(21 * MIN);
      await user.click(screen.getByRole("button", { name: "finish activity" }));
      await user.click(screen.getByRole("button", { name: "I am a grown-up" }));
      await user.click(screen.getByRole("button", { name: "56" }));
      fireEvent.pointerDown(screen.getByRole("button", { name: "Hold to keep playing" }));
      act(() => void vi.advanceTimersByTime(gate.GATE_HOLD_MS + 50));

      playFor(10 * MIN);
      await user.click(screen.getByRole("button", { name: "finish activity" }));
      expect(seen.at(-1)).toBe(false);
      playFor(11 * MIN);
      await user.click(screen.getByRole("button", { name: "finish activity" }));
      expect(seen.at(-1)).toBe(true);
    });

    it("has no accessibility violations: the rest screen and the grown-up question", async () => {
      const user = await openRest();
      await expectNoA11yViolations(document.body);
      await user.click(screen.getByRole("button", { name: "I am a grown-up" }));
      await expectNoA11yViolations(document.body);
    });
  });

  it("outside child mode the hook does nothing", () => {
    function Alone() {
      const { atBoundary } = useBreakReminder();
      return <p>{String(atBoundary())}</p>;
    }
    render(<Alone />);
    expect(screen.getByText("false")).toBeInTheDocument();
  });
});

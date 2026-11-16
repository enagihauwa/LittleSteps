import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as gate from "@/lib/parent-gate";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { ParentGate } from "./ParentGate";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const CHALLENGE = { question: "What is 7 × 8?", options: [54, 56, 63, 48], answer: 56 };

beforeEach(() => {
  push.mockReset();
  vi.spyOn(gate, "createChallenge").mockReturnValue(CHALLENGE);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("ParentGate", () => {
  it("shows a question and passes axe", async () => {
    const { container } = render(<ParentGate />);
    expect(screen.getByRole("group", { name: "What is 7 × 8?" })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it("a wrong answer says so and asks a new question; nothing opens", async () => {
    const user = userEvent.setup();
    render(<ParentGate />);
    await user.click(screen.getByRole("button", { name: "54" }));
    expect(screen.getByText("That was not right")).toBeInTheDocument();
    expect(gate.createChallenge).toHaveBeenCalledTimes(2);
    expect(push).not.toHaveBeenCalled();
  });

  it("the right answer is not enough: the button must also be held", async () => {
    const user = userEvent.setup();
    render(<ParentGate />);
    await user.click(screen.getByRole("button", { name: "56" }));
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Hold to continue" })).toHaveAccessibleDescription(
      /hold Space or Enter/,
    );
  });

  describe("holding", () => {
    async function solve() {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<ParentGate />);
      await user.click(screen.getByRole("button", { name: "56" }));
      return screen.getByRole("button", { name: "Hold to continue" });
    }

    it("a pointer held long enough continues to the parent area", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const button = await solve();
      fireEvent.pointerDown(button);
      act(() => vi.advanceTimersByTime(gate.GATE_HOLD_MS + 50));
      expect(push).toHaveBeenCalledWith("/settings");
    });

    it("letting go early does nothing", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const button = await solve();
      fireEvent.pointerDown(button);
      act(() => vi.advanceTimersByTime(500));
      fireEvent.pointerUp(button);
      act(() => vi.advanceTimersByTime(3000));
      expect(push).not.toHaveBeenCalled();
    });

    it("a held key works the same way, and releasing early cancels", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const button = await solve();
      fireEvent.keyDown(button, { key: " " });
      act(() => vi.advanceTimersByTime(400));
      fireEvent.keyUp(button, { key: " " });
      act(() => vi.advanceTimersByTime(3000));
      expect(push).not.toHaveBeenCalled();
      fireEvent.keyDown(button, { key: "Enter" });
      act(() => vi.advanceTimersByTime(gate.GATE_HOLD_MS + 50));
      expect(push).toHaveBeenCalledWith("/settings");
    });

    it("a screen-reader activation (a click with no pointer or key) is the described alternative", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const button = await solve();
      fireEvent.click(button, { detail: 0 });
      expect(push).toHaveBeenCalledWith("/settings");
    });

    it("an ordinary quick tap (detail 1) does not pass", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const button = await solve();
      fireEvent.click(button, { detail: 1 });
      expect(push).not.toHaveBeenCalled();
    });
  });
});

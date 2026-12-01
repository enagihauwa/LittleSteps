import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FeedbackOverlay } from "./FeedbackOverlay";
import type { ActivityFeedback } from "./useActivityFeedback";

vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level: "off", reduced: true }),
}));

const quiet = {
  status: "idle",
  message: "",
  pulse: 0,
  celebration: null,
  clearCelebration: () => undefined,
} as unknown as ActivityFeedback;
const cheering = { ...quiet, celebration: { id: 1, level: 1 } } as ActivityFeedback;

// jsdom does not lay anything out: the height is whatever the test says it is now.
let height = 0;
Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
  configurable: true,
  get: () => height,
});
afterEach(() => {
  height = 0;
});

describe("the feedback area never gets shorter (TKT-106)", () => {
  it("keeps the room the celebration took after it has gone, so nothing slides under a finger", () => {
    height = 28;
    const { container, rerender } = render(<FeedbackOverlay feedback={quiet} />);
    const area = container.firstElementChild as HTMLElement;
    expect(area.style.minHeight).toBe("28px");

    height = 176;
    rerender(<FeedbackOverlay feedback={cheering} />);
    expect(area.style.minHeight).toBe("176px");

    height = 28; // the celebration is over: its content is gone, its room is not
    rerender(<FeedbackOverlay feedback={quiet} />);
    expect(area.style.minHeight).toBe("176px");
  });
});

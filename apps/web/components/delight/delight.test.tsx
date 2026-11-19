import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useCelebration } from "@/hooks/useCelebration";
import { type CategoryKey, type CelebrationLevel, CELEBRATIONS } from "@/lib/delight";
import type { MotionLevel } from "@/lib/motion-level";
import { expectNoA11yViolations } from "@/test-utils/axe";

import {
  CategoryBackground,
  Celebration,
  IdleMascot,
  MascotReaction,
  PageTransition,
  RevealGroup,
  RevealItem,
} from "./index";

let level: MotionLevel = "full";
vi.mock("@/hooks/useMotionPreference", () => ({ useMotionPreference: () => ({ level }) }));

const play = vi.fn(() => Promise.resolve({ kind: "clip", ended: Promise.resolve() }));
vi.mock("@/hooks/useAudio", () => ({ useAudio: () => ({ play }) }));

const preload = vi.fn();
vi.mock("@/lib/animation/preload", () => ({
  preloadAnimations: (keys: string[]) => preload(keys),
}));

vi.mock("@/components/shared/LottieAnimation", () => ({
  LottieAnimation: ({ animationKey }: { animationKey: string }) => (
    <span data-lottie={animationKey} />
  ),
}));

const LEVELS: CelebrationLevel[] = [1, 2, 3];
const MOTIONS: MotionLevel[] = ["full", "calm", "off"];

beforeEach(() => {
  level = "full";
  play.mockClear();
  preload.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("Celebration", () => {
  it.each(LEVELS)(
    "level %s at full motion: pieces fly out, Lottie joins in, the words show",
    (n) => {
      const { container } = render(<Celebration level={n} />);
      const spec = CELEBRATIONS[n];
      expect(screen.getByRole("status")).toHaveTextContent(spec.caption);
      expect(container.querySelectorAll("[data-particle]")).toHaveLength(spec.particles);
      const lottie = [...container.querySelectorAll("[data-lottie]")].map((e) =>
        e.getAttribute("data-lottie"),
      );
      expect(lottie).toEqual(spec.lottie);
      expect(container.querySelector("[data-star]")).not.toBeNull();
    },
  );

  it.each(["calm", "off"] as const)(
    "%s: no flying pieces and no Lottie, but the star and the words stay",
    (value) => {
      level = value;
      const { container } = render(<Celebration level={3} />);
      expect(container.querySelectorAll("[data-particle]")).toHaveLength(0);
      expect(container.querySelector("[data-lottie]")).toBeNull();
      expect(container.querySelector("[data-star]")).not.toBeNull();
      expect(screen.getByRole("status")).toHaveTextContent("You earned a badge!");
      expect(screen.getByRole("status")).toHaveAttribute("data-motion", value);
    },
  );

  it("can show other words, and never captures a tap (the overlay ignores the pointer)", () => {
    render(<Celebration level={2} caption="Super star!" />);
    expect(screen.getByRole("status")).toHaveTextContent("Super star!");
    expect(screen.getByRole("status").className).toContain("pointer-events-none");
  });

  it.each(LEVELS)("level %s calls onDone when its time is up, at every motion level", (n) => {
    for (const value of MOTIONS) {
      level = value;
      vi.useFakeTimers();
      const onDone = vi.fn();
      const { unmount } = render(<Celebration level={n} onDone={onDone} />);
      act(() => void vi.advanceTimersByTime(CELEBRATIONS[n].ms - 10));
      expect(onDone).not.toHaveBeenCalled();
      act(() => void vi.advanceTimersByTime(20));
      expect(onDone).toHaveBeenCalledTimes(1);
      unmount();
      vi.useRealTimers();
    }
  });

  it("does not call onDone if it goes away first", () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    const { unmount } = render(<Celebration level={1} onDone={onDone} />);
    unmount();
    act(() => void vi.advanceTimersByTime(5000));
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe("useCelebration", () => {
  function Screen() {
    const { celebration, celebrate, clear } = useCelebration();
    return (
      <div>
        <button onClick={() => celebrate(1)}>right</button>
        <button onClick={() => celebrate(3)}>badge</button>
        {celebration ? (
          <Celebration key={celebration.id} level={celebration.level} onDone={clear} />
        ) : null}
      </div>
    );
  }

  it("gets the animations ready early at full motion, and does not load them at calm or off", () => {
    render(<Screen />);
    expect(preload).toHaveBeenCalledWith(["star-burst", "sparkles"]);
    preload.mockClear();
    for (const value of ["calm", "off"] as const) {
      level = value;
      render(<Screen />);
    }
    expect(preload).not.toHaveBeenCalled();
  });

  it("plays the level's sound from the tap, shows the celebration, and clears it when done", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Screen />);
    expect(screen.queryByRole("status")).toBeNull();
    await user.click(screen.getByRole("button", { name: "right" }));
    expect(play).toHaveBeenCalledWith({ audioKey: "chime", text: "Yes!" });
    expect(screen.getByRole("status")).toHaveTextContent("Yes!");
    await user.click(screen.getByRole("button", { name: "badge" }));
    expect(play).toHaveBeenLastCalledWith({ audioKey: "sparkle", text: "You earned a badge!" });
    expect(screen.getByRole("status")).toHaveTextContent("You earned a badge!");
    act(() => void vi.advanceTimersByTime(2100));
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("MascotReaction", () => {
  it.each([
    ["cheer", "cheer", "Well done!"],
    ["think", "thinking", "Hmm, let us see..."],
    ["encourage", "happy", "Nearly! Try again."],
    ["sleepy", "sleepy", "Time for a rest?"],
  ] as const)(
    "%s shows Pip as %s with the words, at every motion level",
    (reaction, expression, words) => {
      for (const value of MOTIONS) {
        level = value;
        const { container, unmount } = render(<MascotReaction reaction={reaction} />);
        expect(container.querySelector("svg")).toHaveAttribute("data-expression", expression);
        expect(screen.getByRole("status")).toHaveTextContent(words);
        expect(container.querySelector("figure")).toHaveAttribute("data-motion", value);
        unmount();
      }
    },
  );

  it("the words can be left out when the screen has its own", () => {
    render(<MascotReaction reaction="cheer" showCaption={false} />);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("IdleMascot", () => {
  it("is a named button that cheers when tapped, and tells the screen", async () => {
    const onTap = vi.fn();
    const user = userEvent.setup();
    const { container } = render(<IdleMascot onTap={onTap} />);
    const button = screen.getByRole("button", { name: "Pip, tap to say hello" });
    expect(container.querySelector("svg")).toHaveAttribute("data-expression", "happy");
    await user.click(button);
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute("data-taps", "1");
    expect(container.querySelector("svg")).toHaveAttribute("data-expression", "cheer");
  });

  it("works from the keyboard", async () => {
    const onTap = vi.fn();
    const user = userEvent.setup();
    render(<IdleMascot onTap={onTap} />);
    await user.tab();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onTap).toHaveBeenCalledTimes(2);
  });

  it.each(["calm", "off"] as const)(
    "%s: still reacts to a tap (a happy face), without bouncing",
    async (value) => {
      level = value;
      const user = userEvent.setup();
      const { container } = render(<IdleMascot />);
      await user.click(screen.getByRole("button"));
      expect(container.querySelector("svg")).toHaveAttribute("data-expression", "cheer");
      if (value === "off") expect(container.querySelector("[data-reaction]")).toBeNull();
    },
  );
});

describe("CategoryBackground", () => {
  const CATEGORIES: [CategoryKey, string][] = [
    ["alphabet", "bg-gradient-sunrise"],
    ["numbers", "bg-gradient-sky"],
    ["colours-shapes", "bg-gradient-sky"],
    ["animals", "bg-gradient-meadow"],
    ["objects", "bg-gradient-sunrise"],
  ];

  it.each(CATEGORIES)("%s: its gradient, with the text on a solid panel", (category, gradient) => {
    const { container } = render(
      <CategoryBackground category={category}>
        <p>Hello</p>
      </CategoryBackground>,
    );
    expect(container.firstElementChild?.className).toContain(gradient);
    const text = screen.getByText("Hello");
    // The text's own container is the solid surface: the AA-checked text-on-surface pair.
    expect(text.parentElement?.className).toContain("bg-surface");
    expect(text.parentElement?.className).toContain("text-fg");
  });

  it("all the decoration is hidden from assistive technology, ignores the pointer, and holds no text", () => {
    const { container } = render(
      <CategoryBackground category="animals">
        <p>Hello</p>
      </CategoryBackground>,
    );
    const decoration = container.querySelector('[aria-hidden="true"]')!;
    expect(decoration.className).toContain("pointer-events-none");
    expect(decoration.textContent ?? "").not.toContain("Hello");
    expect(decoration.contains(screen.getByText("Hello"))).toBe(false);
  });

  it("can skip the panel when the screen provides its own solid surfaces", () => {
    render(
      <CategoryBackground category="numbers" panel={false}>
        <p>Hello</p>
      </CategoryBackground>,
    );
    expect(screen.getByText("Hello").parentElement?.className).not.toContain("bg-surface");
  });

  it.each(MOTIONS)("%s: always shows the content and says which level it is at", (value) => {
    level = value;
    const { container } = render(
      <CategoryBackground category="alphabet">
        <p>Hello</p>
      </CategoryBackground>,
    );
    expect(screen.getByText("Hello")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("data-motion", value);
  });
});

describe("transitions", () => {
  it.each(MOTIONS)(
    "%s: PageTransition has the content in the page from the first moment",
    (value) => {
      level = value;
      render(
        <PageTransition transitionKey="a">
          <p>Page</p>
        </PageTransition>,
      );
      expect(screen.getByText("Page")).toBeInTheDocument();
      if (value === "off") expect(screen.getByText("Page")).toBeVisible();
    },
  );

  it("PageTransition shows the new page when the key changes", () => {
    const { rerender } = render(
      <PageTransition transitionKey="a">
        <p>One</p>
      </PageTransition>,
    );
    rerender(
      <PageTransition transitionKey="b">
        <p>Two</p>
      </PageTransition>,
    );
    expect(screen.getByText("Two")).toBeInTheDocument();
    expect(screen.queryByText("One")).toBeNull();
  });

  it.each(MOTIONS)("%s: RevealGroup shows every tile", (value) => {
    level = value;
    render(
      <RevealGroup>
        {["A", "B", "C"].map((x) => (
          <RevealItem key={x}>
            <p>{x}</p>
          </RevealItem>
        ))}
      </RevealGroup>,
    );
    for (const x of ["A", "B", "C"]) expect(screen.getByText(x)).toBeInTheDocument();
  });
});

describe("accessibility", () => {
  it.each(MOTIONS)("%s: no violations in any delight component", async (value) => {
    level = value;
    const { container } = render(
      <div>
        <Celebration level={3} />
        <MascotReaction reaction="encourage" />
        <IdleMascot />
        <CategoryBackground category="animals">
          <p>Content</p>
        </CategoryBackground>
        <PageTransition transitionKey="x">
          <RevealGroup>
            <RevealItem>
              <p>Tile</p>
            </RevealItem>
          </RevealGroup>
        </PageTransition>
      </div>,
    );
    await expectNoA11yViolations(container);
    fireEvent.click(screen.getByRole("button"));
    await expectNoA11yViolations(container);
  });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MotionLevel } from "@/lib/motion-level";
import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { SEED_REWARDS } from "../../../../prisma/seed-data/rewards";
import { ActiveChildProvider } from "../children/ActiveChildProvider";
import { BADGE_KEYS, BadgeArt } from "./BadgeArt";
import { BadgePreview } from "./BadgePreview";
import { BadgeReveal } from "./BadgeReveal";
import { LOCKED_HINT, RewardsShelf } from "./RewardsShelf";

vi.mock("@/services/apiClient", () => ({ apiClient: { get: vi.fn() } }));
vi.mock("next/navigation", () => ({ useParams: () => ({ childId: "c1" }), notFound: vi.fn() }));
const play = vi.fn(() => Promise.resolve({ kind: "speech", ended: Promise.resolve() }));
// Like the real hook, this gives a NEW play function on every render.
vi.mock("@/hooks/useAudio", () => ({
  useAudio: () => ({
    play: (request: unknown) => (play as (r: unknown) => unknown)(request),
    muted: false,
    setMuted: vi.fn(),
  }),
}));
let level: MotionLevel = "full";
vi.mock("@/hooks/useMotionPreference", () => ({
  useMotionPreference: () => ({ level, reduced: level !== "full" }),
}));
vi.mock("@/components/shared/LottieAnimation", () => ({ LottieAnimation: () => <span /> }));
vi.mock("@/lib/animation/preload", () => ({ preloadAnimations: () => undefined }));

const get = vi.mocked(apiClient.get);
const CHILD = { id: "c1", nickname: "Mia", ageGroup: "AGE_3", avatarKey: "fox", createdAt: "x" };

const shelfOf = (earnedCodes: string[]) =>
  SEED_REWARDS.map((r) => ({
    code: r.code,
    title: r.title,
    description: r.description,
    type: r.type,
    iconKey: r.iconKey,
    earnedAt: earnedCodes.includes(r.code) ? "2026-11-21T10:00:00.000Z" : null,
  }));

let shelf = shelfOf([]);
let shelfError: ApiError | null = null;

beforeEach(() => {
  level = "full";
  play.mockClear();
  shelf = shelfOf([]);
  shelfError = null;
  get.mockReset().mockImplementation(((path: string) => {
    if (path === "/children/c1") return Promise.resolve(CHILD);
    if (path === "/children/c1/rewards") {
      return shelfError ? Promise.reject(shelfError) : Promise.resolve(shelf);
    }
    return Promise.reject(
      new ApiError({ kind: "http", status: 404, code: "NOT_FOUND", message: "x" }),
    );
  }) as never);
});

function renderWithChild(ui: React.ReactElement) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ActiveChildProvider>{ui}</ActiveChildProvider>
    </QueryClientProvider>,
  );
}

describe("badge art", () => {
  it("has its own picture for every badge the catalogue has", () => {
    for (const reward of SEED_REWARDS) expect(BADGE_KEYS).toContain(reward.iconKey);
  });

  it.each(BADGE_KEYS)("%s draws, with no raw colours and no text alternative noise", (key) => {
    const { container } = render(<BadgeArt iconKey={key} />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg.getAttribute("data-badge")).toBe(key);
    expect(svg.outerHTML).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  });

  it("every badge looks different from the others", () => {
    const drawings = BADGE_KEYS.map((key) => {
      const { container, unmount } = render(<BadgeArt iconKey={key} />);
      const html = container.innerHTML;
      unmount();
      return html;
    });
    expect(new Set(drawings).size).toBe(BADGE_KEYS.length);
  });

  it("a locked badge is a plain silhouette in one soft ink, not the coloured badge", () => {
    const earned = render(<BadgeArt iconKey="rocket" />).container.innerHTML;
    const { container } = render(<BadgeArt iconKey="rocket" locked />);
    expect(container.querySelector("svg")).toHaveAttribute("data-locked", "true");
    expect(container.innerHTML).not.toBe(earned);
    expect(container.innerHTML).not.toContain("--color-sticker");
  });

  it("an unknown picture key still shows a badge (a plain star)", () => {
    const { container } = render(<BadgeArt iconKey="a-new-one" />);
    expect(container.querySelector("svg")).toHaveAttribute("data-badge", "fallback");
  });
});

describe("the rewards shelf", () => {
  it("shows found badges in colour with their words, and the rest as gentle silhouettes", async () => {
    shelf = shelfOf(["first-lesson", "explorer"]);
    renderWithChild(<RewardsShelf />);
    expect(await screen.findByRole("heading", { name: "My badges" })).toBeInTheDocument();
    expect(screen.getByText(`You found 2 of ${SEED_REWARDS.length} badges!`)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^First lesson!.*Earned$/ })).toBeInTheDocument();
    expect(screen.getByText("You finished your very first lesson.")).toBeInTheDocument();
    const locked = screen.getAllByRole("button", { name: /^A badge to find Keep playing/ });
    expect(locked).toHaveLength(SEED_REWARDS.length - 2);
    expect(screen.getAllByText(LOCKED_HINT).length).toBe(locked.length);
  });

  it("never uses failure words: locked badges are 'to find', not lost", async () => {
    renderWithChild(<RewardsShelf />);
    await screen.findByRole("heading", { name: "My badges" });
    expect(screen.getByText("Your first badge is waiting for you!")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(
      /fail|wrong|lost|missing|locked|sorry|can't|cannot/i,
    );
  });

  it("tapping a found badge says its words, and a locked one says the gentle hint", async () => {
    const user = userEvent.setup();
    shelf = shelfOf(["first-lesson"]);
    renderWithChild(<RewardsShelf />);
    await user.click(await screen.findByRole("button", { name: /^First lesson!.*Earned$/ }));
    expect(play).toHaveBeenLastCalledWith({
      text: "First lesson!. You finished your very first lesson.",
    });
    await user.click(screen.getAllByRole("button", { name: /^A badge to find Keep playing/ })[0]!);
    expect(play).toHaveBeenLastCalledWith({ text: LOCKED_HINT });
  });

  it("says kindly when the badges cannot be loaded, and can try again", async () => {
    const user = userEvent.setup();
    shelfError = new ApiError({ kind: "network", status: 0, message: "boom" });
    renderWithChild(<RewardsShelf />);
    const retry = await screen.findByRole("button", { name: /try again/i });
    expect(document.body.textContent).not.toMatch(/boom|error|network/i);
    shelfError = null;
    await user.click(retry);
    expect(await screen.findByRole("heading", { name: "My badges" })).toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    shelf = shelfOf(["first-lesson", "lessons-5"]);
    const { container } = renderWithChild(<RewardsShelf />);
    await screen.findByRole("heading", { name: "My badges" });
    await expectNoA11yViolations(container);
  });
});

describe("the badge preview on the child's home", () => {
  it("shows the newest badges and a big link to the shelf", async () => {
    shelf = shelfOf(["first-lesson", "lessons-5"]);
    renderWithChild(<BadgePreview />);
    expect(await screen.findByText("You found 2 badges!")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all my badges" })).toHaveAttribute(
      "href",
      "/play/c1/rewards",
    );
  });

  it("invites the child to play when nothing is found yet, with soft silhouettes", async () => {
    const { container } = renderWithChild(<BadgePreview />);
    expect(await screen.findByText("Play to find your first badge!")).toBeInTheDocument();
    expect(container.querySelectorAll('[data-locked="true"]').length).toBeGreaterThan(0);
  });

  it("is quiet while loading and if it cannot load, so the home is never spoilt", async () => {
    shelfError = new ApiError({ kind: "network", status: 0, message: "x" });
    const { container } = renderWithChild(<BadgePreview />);
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith("/children/c1/rewards", expect.anything()),
    );
    expect(container.querySelector("section")).toBeNull();
  });
});

describe("the badge reveal", () => {
  const rewards = [
    {
      code: "first-lesson",
      title: "First lesson!",
      description: "You finished your very first lesson.",
      type: "MILESTONE" as const,
      iconKey: "seedling",
    },
    {
      code: "perfect-game",
      title: "Super game",
      description: "A game with no try again.",
      type: "BADGE" as const,
      iconKey: "sparkle",
    },
  ];

  it("is a dialog that shows the badge with its name and words, once, and says Hooray", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<BadgeReveal rewards={[rewards[0]!]} onClose={onClose} shelfHref="/play/c1/rewards" />);
    const dialog = screen.getByRole("dialog", { name: "You earned a badge!" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("First lesson!")).toBeInTheDocument();
    expect(screen.getByText("You finished your very first lesson.")).toBeInTheDocument();
    expect(dialog.querySelector('[data-badge="seedling"]')).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Hooray!" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("plays the chime once for each badge, not again on every render (no render loop)", async () => {
    const user = userEvent.setup();
    const props = { onClose: vi.fn(), shelfHref: "/x" };
    const { rerender } = render(<BadgeReveal rewards={rewards} {...props} />);
    const chimes = () =>
      play.mock.calls.filter((c) => {
        const request = (c as unknown[])[0] as { audioKey?: string } | undefined;
        return !!request?.audioKey;
      }).length;
    expect(chimes()).toBe(1);
    rerender(<BadgeReveal rewards={rewards} {...props} onClose={vi.fn()} />);
    rerender(<BadgeReveal rewards={rewards} {...props} onClose={vi.fn()} />);
    expect(chimes()).toBe(1);
    await user.click(screen.getByRole("button", { name: "Next badge" }));
    expect(chimes()).toBe(2);
  });

  it("takes focus, so a keyboard child can carry on straight away", () => {
    render(<BadgeReveal rewards={[rewards[0]!]} onClose={vi.fn()} shelfHref="/x" />);
    expect(screen.getByRole("button", { name: "Hooray!" })).toHaveFocus();
  });

  it("shows several new badges one after another, then closes", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<BadgeReveal rewards={rewards} onClose={onClose} shelfHref="/x" />);
    expect(screen.getByText("First lesson!")).toBeInTheDocument();
    expect(screen.getByText("Badge 1 of 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next badge" }));
    expect(screen.getByText("Super game")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Hooray!" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a tap anywhere or Escape moves on, so it can never trap a child", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    const { unmount } = render(
      <BadgeReveal rewards={[rewards[0]!]} onClose={onClose} shelfHref="/x" />,
    );
    await user.click(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
    const again = vi.fn();
    render(<BadgeReveal rewards={rewards} onClose={again} shelfHref="/x" />);
    await user.keyboard("{Escape}");
    expect(again).toHaveBeenCalledTimes(1);
  });

  it("can be heard, and leads to the shelf", async () => {
    const user = userEvent.setup();
    render(<BadgeReveal rewards={[rewards[0]!]} onClose={vi.fn()} shelfHref="/play/c1/rewards" />);
    await user.click(screen.getByRole("button", { name: "Hear it" }));
    expect(play).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "Hooray! You earned First lesson!. You finished your very first lesson.",
      }),
    );
    expect(screen.getByRole("link", { name: "See my badges" })).toHaveAttribute(
      "href",
      "/play/c1/rewards",
    );
  });

  it.each(["full", "calm", "off"] as MotionLevel[])(
    "shows the same words at motion level %s, with a celebration",
    (l) => {
      level = l;
      const { container } = render(
        <BadgeReveal rewards={[rewards[0]!]} onClose={vi.fn()} shelfHref="/x" />,
      );
      expect(screen.getByText("First lesson!")).toBeInTheDocument();
      expect(container.querySelector('[data-level="3"]')).not.toBeNull();
      expect(container.querySelector(`[data-motion="${l}"]`)).not.toBeNull();
    },
  );

  it("has no accessibility violations", async () => {
    const { container } = render(
      <BadgeReveal rewards={rewards} onClose={vi.fn()} shelfHref="/x" />,
    );
    await expectNoA11yViolations(container);
  });
});

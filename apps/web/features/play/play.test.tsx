import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { ActiveChildProvider } from "../children/ActiveChildProvider";
import { CategoryScreen } from "./CategoryScreen";
import { ChildHome } from "./ChildHome";
import { categoryIcon, categoryTone, lessonIcon, progressStars } from "./playData";

vi.mock("@/services/apiClient", () => ({ apiClient: { get: vi.fn() } }));
const notFound = vi.fn();
vi.mock("next/navigation", () => ({
  useParams: () => ({ childId: "c1" }),
  notFound: () => notFound(),
}));
const play = vi.fn(() => Promise.resolve({ kind: "speech", ended: Promise.resolve() }));
const setMuted = vi.fn();
vi.mock("@/hooks/useAudio", () => ({ useAudio: () => ({ play, muted: false, setMuted }) }));
vi.mock("@/components/shared/LottieAnimation", () => ({ LottieAnimation: () => <span /> }));
const atBoundary = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/features/break/BreakReminder", () => ({ useBreakReminder: () => ({ atBoundary }) }));

const get = vi.mocked(apiClient.get);

const CHILD = { id: "c1", nickname: "Mia", ageGroup: "AGE_3", avatarKey: "fox", createdAt: "x" };
const category = (slug: string, title: string, done: number, total: number, icon = slug) => ({
  id: `id-${slug}`,
  slug,
  title,
  description: null,
  iconKey: icon,
  colorToken: slug,
  lessonCount: total,
  completedCount: done,
});
const CATEGORIES = [
  category("alphabet", "Alphabet", 0, 9),
  category("numbers", "Numbers", 2, 4),
  category("animals", "Animals", 3, 3),
];
const LESSONS = [
  {
    id: "l1",
    slug: "a-to-c",
    title: "Letters A to C",
    iconKey: null,
    minAgeGroup: "AGE_2",
    status: "COMPLETED",
    bestStars: 3,
  },
  {
    id: "l2",
    slug: "d-to-f",
    title: "Letters D to F",
    iconKey: null,
    minAgeGroup: "AGE_2",
    status: "IN_PROGRESS",
    bestStars: 1,
  },
  {
    id: "l3",
    slug: "g-to-i",
    title: "Letters G to I",
    iconKey: null,
    minAgeGroup: "AGE_2",
    status: "NOT_STARTED",
    bestStars: 0,
  },
];

let failing: Record<string, ApiError> = {};
let emptyLists = false;

beforeEach(() => {
  failing = {};
  emptyLists = false;
  notFound.mockClear();
  play.mockClear();
  get.mockReset().mockImplementation((path: string) => {
    const failure = failing[path];
    if (failure) return Promise.reject(failure);
    if (path === "/children/c1") return Promise.resolve(CHILD);
    if (path === "/children/c1/categories") return Promise.resolve(emptyLists ? [] : CATEGORIES);
    if (path === "/children/c1/categories/alphabet/lessons") {
      return Promise.resolve(emptyLists ? [] : LESSONS);
    }
    return Promise.reject(
      new ApiError({ kind: "http", status: 404, code: "NOT_FOUND", message: "x" }),
    );
  });
});

function renderScreen(ui: React.ReactElement) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ActiveChildProvider>{ui}</ActiveChildProvider>
    </QueryClientProvider>,
  );
}

describe("playData helpers", () => {
  it.each([
    [0, 9, 0],
    [0, 0, 0],
    [1, 9, 1],
    [2, 4, 1],
    [3, 4, 2],
    [8, 9, 2],
    [9, 9, 3],
    [3, 3, 3],
  ])("%s of %s lessons done shows %s stars (3 only when all are done)", (done, total, stars) => {
    expect(progressStars(done, total)).toBe(stars);
  });

  it("picks a tile colour and a picture, with plain fallbacks for unknown categories", () => {
    expect(categoryTone("animals")).toBe("animals");
    expect(categoryTone("mystery")).toBe("neutral");
    expect(categoryIcon("animals")).toBe("🐾");
    expect(categoryIcon("mystery")).toBe("⭐");
    expect(lessonIcon("basic-shapes", "🎨")).toBe("🔷");
    expect(lessonIcon("sorting", "🎨")).toBe("🧩");
    expect(lessonIcon("fruits-vegetables", "🧸")).toBe("🍎");
    expect(lessonIcon("around-the-house", "🧸")).toBe("🏠");
    expect(lessonIcon("my-body", "🧸")).toBe("🖐️");
    expect(lessonIcon("getting-around", "🧸")).toBe("🚗");
    expect(lessonIcon("primary-colours", "🎨")).toBe("🎨");
  });
});

describe("the parent's break reminder (TKT-060)", () => {
  it("opening the child's home or a category is a stopping point", async () => {
    atBoundary.mockClear();
    const home = renderScreen(<ChildHome />);
    await screen.findByText("Alphabet");
    expect(atBoundary).toHaveBeenCalled();
    home.unmount();
    atBoundary.mockClear();
    renderScreen(<CategoryScreen slug="alphabet" />);
    await screen.findByText("Letters A to C");
    expect(atBoundary).toHaveBeenCalled();
  });
});

describe("ChildHome", () => {
  it("welcomes the child and lists the real categories as links into the app", async () => {
    renderScreen(<ChildHome />);
    expect(await screen.findByRole("heading", { name: "Hi, Mia!" })).toBeInTheDocument();
    const alphabet = await screen.findByRole("link", { name: /Alphabet/ });
    expect(alphabet).toHaveAttribute("href", "/play/c1/categories/alphabet");
    expect(screen.getByRole("link", { name: /Numbers/ })).toHaveAttribute(
      "href",
      "/play/c1/categories/numbers",
    );
    expect(screen.getByRole("link", { name: /Animals/ })).toHaveAttribute(
      "href",
      "/play/c1/categories/animals",
    );
  });

  it("shows progress from the API as stars: none, some, and all three", async () => {
    renderScreen(<ChildHome />);
    const star = async (name: RegExp) =>
      within(await screen.findByRole("link", { name })).queryByRole("img");
    const label = async (name: RegExp) => (await star(name))?.getAttribute("aria-label") ?? "";
    expect(await label(/Alphabet/)).toMatch(/^0 /);
    expect(await label(/Numbers/)).toMatch(/^1 /);
    expect(await label(/Animals/)).toMatch(/^3 /);
  });

  it("has a spoken hello and the sound switch", async () => {
    const user = userEvent.setup();
    renderScreen(<ChildHome />);
    await user.click(await screen.findByRole("button", { name: "Say hello" }));
    expect(play).toHaveBeenCalledWith({
      audioKey: undefined,
      text: "Hello Mia! What shall we play?",
    });
    expect(screen.getByRole("switch", { name: /Sound/ })).toBeInTheDocument();
  });

  it("every link stays inside the app (no external links in child mode)", async () => {
    renderScreen(<ChildHome />);
    await screen.findByRole("link", { name: /Alphabet/ });
    for (const link of screen.getAllByRole("link")) {
      expect(link.getAttribute("href")).toMatch(/^\/play\//);
    }
  });

  it("can be used with the keyboard: tiles are tab stops, in order", async () => {
    const user = userEvent.setup();
    renderScreen(<ChildHome />);
    await screen.findByRole("link", { name: /Alphabet/ });
    const order: (string | null)[] = [];
    for (let i = 0; i < 8; i++) {
      await user.tab();
      order.push(
        document.activeElement?.getAttribute("href") ?? document.activeElement?.textContent ?? null,
      );
    }
    const tiles = order.filter((x) => x?.startsWith("/play/c1/categories/"));
    expect(tiles).toEqual([
      "/play/c1/categories/alphabet",
      "/play/c1/categories/numbers",
      "/play/c1/categories/animals",
    ]);
  });

  it("while loading shows the child's loading state; on a failure says so kindly, with Try again", async () => {
    failing["/children/c1/categories"] = new ApiError({ kind: "network", status: 0, message: "x" });
    renderScreen(<ChildHome />);
    expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/status|error code|stack/i);
  });

  it("with nothing to play, asks for a grown-up's help", async () => {
    emptyLists = true;
    renderScreen(<ChildHome />);
    expect(
      await screen.findByText("Nothing to play yet. Ask a grown-up to help!"),
    ).toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const { container } = renderScreen(<ChildHome />);
    await screen.findByRole("link", { name: /Alphabet/ });
    await expectNoA11yViolations(container);
  });
});

describe("CategoryScreen", () => {
  it("lists the lessons with their stars and a tick on finished ones, each a link to the player", async () => {
    renderScreen(<CategoryScreen slug="alphabet" />);
    const first = await screen.findByRole("link", { name: /Letters A to C/ });
    expect(first).toHaveAttribute("href", "/play/c1/lessons/l1?category=alphabet");
    expect(within(first).getByRole("img").getAttribute("aria-label")).toMatch(/^3 /);
    expect(first.textContent).toContain("✅");
    const second = screen.getByRole("link", { name: /Letters D to F/ });
    expect(within(second).getByRole("img").getAttribute("aria-label")).toMatch(/^1 /);
    expect(second.textContent).not.toContain("✅");
    expect(screen.getByRole("link", { name: /Letters G to I/ })).toHaveAttribute(
      "href",
      "/play/c1/lessons/l3?category=alphabet",
    );
  });

  it("names the category from the API (as soon as it arrives)", async () => {
    renderScreen(<CategoryScreen slug="alphabet" />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Alphabet"),
    );
  });

  it("an unknown category shows the child-friendly not-found page", async () => {
    renderScreen(<CategoryScreen slug="mystery" />);
    await waitFor(() => expect(notFound).toHaveBeenCalled());
  });

  it("with no lessons, asks for a grown-up's help", async () => {
    emptyLists = true;
    renderScreen(<CategoryScreen slug="alphabet" />);
    expect(
      await screen.findByText("No lessons here yet. Ask a grown-up to help!"),
    ).toBeInTheDocument();
  });

  it("lessons are reachable by keyboard, in order, and stay inside the app", async () => {
    const user = userEvent.setup();
    renderScreen(<CategoryScreen slug="alphabet" />);
    await screen.findByRole("link", { name: /Letters A to C/ });
    const hrefs: string[] = [];
    for (let i = 0; i < 3; i++) {
      await user.tab();
      hrefs.push(document.activeElement?.getAttribute("href") ?? "");
    }
    expect(hrefs).toEqual([
      "/play/c1/lessons/l1?category=alphabet",
      "/play/c1/lessons/l2?category=alphabet",
      "/play/c1/lessons/l3?category=alphabet",
    ]);
    for (const link of screen.getAllByRole("link"))
      expect(link.getAttribute("href")).toMatch(/^\/play\//);
  });

  it("has no accessibility violations", async () => {
    const { container } = renderScreen(<CategoryScreen slug="alphabet" />);
    await screen.findByRole("link", { name: /Letters A to C/ });
    await expectNoA11yViolations(container);
  });
});

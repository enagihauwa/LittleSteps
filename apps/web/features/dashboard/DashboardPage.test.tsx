import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { DashboardPage } from "./DashboardPage";

vi.mock("@/services/apiClient", () => ({ apiClient: { get: vi.fn() } }));
const get = vi.mocked(apiClient.get);

const MIA = { id: "c1", nickname: "Mia", ageGroup: "AGE_3", avatarKey: "fox", createdAt: "x" };
const LEO = { id: "c2", nickname: "Leo", ageGroup: "AGE_5", avatarKey: "owl", createdAt: "x" };

const category = (
  slug: string,
  title: string,
  lessonCount: number,
  completedCount: number,
  stars: number,
  explored: boolean,
) => ({
  slug,
  title,
  lessonCount,
  completedCount,
  stars,
  explored,
});
const PLAYED = {
  totalStars: 6,
  lessons: { completed: 2, total: 22 },
  categories: [
    category("alphabet", "Alphabet", 9, 2, 6, true),
    category("numbers", "Numbers", 4, 0, 0, false),
  ],
  categoriesExplored: 1,
  rewards: { earned: 2, total: 11 },
  lastPlayedAt: "2026-11-21T08:50:31.316Z",
  completedLessons: [],
};
const NOT_PLAYED = {
  totalStars: 0,
  lessons: { completed: 0, total: 22 },
  categories: [category("alphabet", "Alphabet", 9, 0, 0, false)],
  categoriesExplored: 0,
  rewards: { earned: 0, total: 11 },
  lastPlayedAt: null,
  completedLessons: [],
};

let children: unknown[] = [MIA];
let summaries: Record<string, unknown> = { c1: PLAYED, c2: NOT_PLAYED };
let failures: ApiError[] = [];
let summaryFailures: ApiError[] = [];

beforeEach(() => {
  children = [MIA];
  summaries = { c1: PLAYED, c2: NOT_PLAYED };
  failures = [];
  summaryFailures = [];
  window.localStorage.clear();
  get.mockReset().mockImplementation(((path: string) => {
    const failure = failures.shift();
    if (failure) return Promise.reject(failure);
    if (path === "/children") return Promise.resolve(children);
    const match = /^\/children\/(\w+)\/dashboard\/summary$/.exec(path);
    const summaryFailure = match ? summaryFailures.shift() : undefined;
    if (summaryFailure) return Promise.reject(summaryFailure);
    if (match && summaries[match[1]!]) return Promise.resolve(summaries[match[1]!]);
    return Promise.reject(
      new ApiError({ kind: "http", status: 404, code: "NOT_FOUND", message: "x" }),
    );
  }) as never);
});
afterEach(() => vi.restoreAllMocks());

function renderPage() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DashboardPage />
    </QueryClientProvider>,
  );
}

describe("the parent dashboard", () => {
  it("shows a loading state, then the child's real numbers", async () => {
    renderPage();
    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(await screen.findByText("6")).toBeInTheDocument();
    expect(screen.getByText("2 of 22")).toBeInTheDocument(); // lessons
    expect(screen.getByText("1 of 2")).toBeInTheDocument(); // categories explored of those listed
    expect(screen.getByText("2 of 11")).toBeInTheDocument(); // badges
    expect(screen.getByText("Mia last played on 21 November 2026.")).toBeInTheDocument();
  });

  it("every number has a label, so a screen reader hears what it is", async () => {
    renderPage();
    await screen.findByText("2 of 22");
    for (const label of ["Stars", "Lessons", "Categories", "Badges"]) {
      expect(screen.getByText(label).tagName).toBe("DT");
    }
  });

  it("shows each category with its words, an explored label (not colour alone) and a bar with a text alternative", async () => {
    renderPage();
    await screen.findByText("2 of 22");
    const alphabet = document.querySelector('[data-category="alphabet"]') as HTMLElement;
    expect(within(alphabet).getByText("2 of 9 lessons")).toBeInTheDocument();
    expect(within(alphabet).getByText("Explored")).toBeInTheDocument();
    const bar = within(alphabet).getByRole("progressbar", { name: "Alphabet: lessons completed" });
    expect(bar).toHaveAttribute("aria-valuenow", "2");
    expect(bar).toHaveAttribute("aria-valuemax", "9");
    expect(bar).toHaveAttribute("aria-valuetext", "2 of 9");
    const numbers = document.querySelector('[data-category="numbers"]') as HTMLElement;
    expect(within(numbers).getByText("Not tried yet")).toBeInTheDocument();
    expect(within(numbers).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("links to the report and the history of the shown child", async () => {
    renderPage();
    await screen.findByText("2 of 22");
    expect(screen.getByRole("link", { name: "Progress report" })).toHaveAttribute(
      "href",
      "/dashboard/c1/report",
    );
    expect(screen.getByRole("link", { name: "Activity history" })).toHaveAttribute(
      "href",
      "/dashboard/c1/history",
    );
  });

  it("a child who has not played shows a friendly empty state (not an error) and zeros", async () => {
    children = [LEO];
    renderPage();
    expect(
      await screen.findByRole("heading", { name: "Leo has not played yet" }),
    ).toBeInTheDocument();
    expect(screen.getByText("0 of 22")).toBeInTheDocument();
    expect(screen.queryByText(/last played on/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to Children" })).toHaveAttribute(
      "href",
      "/children",
    );
  });

  it("with no children it says so and offers to add one", async () => {
    children = [];
    renderPage();
    expect(await screen.findByRole("heading", { name: "No children yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a child" })).toHaveAttribute("href", "/children");
    expect(get).not.toHaveBeenCalledWith(expect.stringContaining("dashboard"), expect.anything());
  });

  it("a single child has no selector", async () => {
    renderPage();
    await screen.findByText("2 of 22");
    expect(screen.queryByLabelText("Child")).not.toBeInTheDocument();
  });

  it("switches between children, updating the numbers, and remembers the choice in this browser", async () => {
    const user = userEvent.setup();
    children = [MIA, LEO];
    renderPage();
    await screen.findByText("Mia last played on 21 November 2026.");
    await user.selectOptions(screen.getByLabelText("Child"), "c2");
    expect(
      await screen.findByRole("heading", { name: "Leo has not played yet" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("2 of 22")).not.toBeInTheDocument();
    expect(window.localStorage.getItem("littlesteps.dashboard.child")).toBe("c2");
    expect(screen.getByRole("link", { name: "Progress report" })).toHaveAttribute(
      "href",
      "/dashboard/c2/report",
    );
  });

  it("opens on the remembered child, and ignores a remembered child that no longer exists", async () => {
    children = [MIA, LEO];
    window.localStorage.setItem("littlesteps.dashboard.child", "c2");
    const first = renderPage();
    expect(
      await screen.findByRole("heading", { name: "Leo has not played yet" }),
    ).toBeInTheDocument();
    first.unmount();
    window.localStorage.setItem("littlesteps.dashboard.child", "gone");
    renderPage();
    expect(await screen.findByText("Mia last played on 21 November 2026.")).toBeInTheDocument();
  });

  it("works when the browser blocks storage", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const user = userEvent.setup();
    children = [MIA, LEO];
    renderPage();
    await screen.findByText("2 of 22");
    await user.selectOptions(screen.getByLabelText("Child"), "c2");
    expect(
      await screen.findByRole("heading", { name: "Leo has not played yet" }),
    ).toBeInTheDocument();
  });

  it("has no accessibility violations: with data, and the empty states", async () => {
    const { container, unmount } = renderPage();
    await screen.findByText("2 of 22");
    await expectNoA11yViolations(container);
    unmount();
    children = [LEO];
    const second = renderPage();
    await screen.findByRole("heading", { name: "Leo has not played yet" });
    await expectNoA11yViolations(second.container);
    second.unmount();
    children = [];
    const third = renderPage();
    await screen.findByRole("heading", { name: "No children yet" });
    await expectNoA11yViolations(third.container);
  });
});

describe("loading and errors", () => {
  it("shows a busy placeholder while the numbers load", async () => {
    const releases: ((v: unknown) => void)[] = [];
    get.mockImplementation(((path: string) =>
      path === "/children"
        ? Promise.resolve([MIA])
        : new Promise((resolve) => {
            releases.push(resolve);
          })) as never);
    const { container } = renderPage();
    // The summary request has started, and its skeleton is showing.
    await waitFor(() => expect(releases.length).toBeGreaterThan(0));
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByText("2 of 22")).not.toBeInTheDocument();
    for (const release of releases) release(PLAYED);
    expect(await screen.findByText("2 of 22")).toBeInTheDocument();
  });

  it("a failing summary shows a friendly message and Try again fetches it, keeping the child shown", async () => {
    const user = userEvent.setup();
    summaryFailures = [new ApiError({ kind: "network", status: 0, message: "boom" })];
    renderPage();
    expect(await screen.findByText("Mia")).toBeInTheDocument();
    const retry = await screen.findByRole("button", { name: /try again/i });
    expect(document.body.textContent).not.toMatch(/boom/);
    await user.click(retry);
    expect(await screen.findByText("2 of 22")).toBeInTheDocument();
  });

  it("a failing child list shows a friendly message with Try again", async () => {
    const user = userEvent.setup();
    failures = [new ApiError({ kind: "network", status: 0, message: "boom" })];
    renderPage();
    const retry = await screen.findByRole("button", { name: /try again/i });
    expect(document.body.textContent).not.toMatch(/boom/);
    await user.click(retry);
    expect(await screen.findByText("2 of 22")).toBeInTheDocument();
  });
});

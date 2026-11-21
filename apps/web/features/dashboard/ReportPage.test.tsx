import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { ReportPage } from "./ReportPage";

vi.mock("@/services/apiClient", () => ({ apiClient: { get: vi.fn() } }));
const get = vi.mocked(apiClient.get);

const MIA = { id: "c1", nickname: "Mia", ageGroup: "AGE_3", avatarKey: "fox", createdAt: "x" };

const SUMMARY = {
  totalStars: 6,
  lessons: { completed: 1, total: 3 },
  categories: [
    {
      slug: "alphabet",
      title: "Alphabet",
      lessonCount: 2,
      completedCount: 1,
      stars: 6,
      explored: true,
    },
    {
      slug: "numbers",
      title: "Numbers",
      lessonCount: 1,
      completedCount: 0,
      stars: 0,
      explored: false,
    },
  ],
  categoriesExplored: 1,
  rewards: { earned: 1, total: 2 },
  lastPlayedAt: "2026-11-21T08:50:31.316Z",
  completedLessons: [],
};
const lesson = (
  id: string,
  title: string,
  status: string,
  bestStars: number,
  completedAt: string | null,
) => ({
  id,
  slug: id,
  title,
  status,
  bestStars,
  completedAt,
  lastPlayedAt: completedAt,
});
const PROGRESS = [
  {
    slug: "alphabet",
    title: "Alphabet",
    lessonCount: 2,
    completedCount: 1,
    stars: 6,
    lessons: [
      lesson("l1", "Letters A to C", "COMPLETED", 3, "2026-11-20T10:00:00.000Z"),
      lesson("l2", "Letters D to F", "IN_PROGRESS", 0, null),
    ],
  },
  {
    slug: "numbers",
    title: "Numbers",
    lessonCount: 1,
    completedCount: 0,
    stars: 0,
    lessons: [lesson("l3", "Count to 3", "NOT_STARTED", 0, null)],
  },
];
const REWARDS = [
  {
    code: "first-lesson",
    title: "First lesson",
    description: "Finished a first lesson",
    type: "BADGE",
    iconKey: "star",
    earnedAt: "2026-11-20T10:00:00.000Z",
  },
  {
    code: "explorer",
    title: "Explorer",
    description: "Tried every category",
    type: "BADGE",
    iconKey: "map",
    earnedAt: null,
  },
];

let children: unknown[] = [MIA];
let failProgress = 0;

beforeEach(() => {
  children = [MIA];
  failProgress = 0;
  get.mockReset().mockImplementation(((path: string) => {
    if (path === "/children") return Promise.resolve(children);
    if (path === "/children/c1/dashboard/summary") return Promise.resolve(SUMMARY);
    if (path === "/children/c1/progress") {
      if (failProgress-- > 0) {
        return Promise.reject(
          new ApiError({ kind: "http", status: 500, code: "INTERNAL_ERROR", message: "x" }),
        );
      }
      return Promise.resolve(PROGRESS);
    }
    if (path === "/children/c1/rewards") return Promise.resolve(REWARDS);
    return Promise.reject(
      new ApiError({ kind: "http", status: 404, code: "NOT_FOUND", message: "x" }),
    );
  }) as never);
});
afterEach(() => vi.restoreAllMocks());

function renderPage(childId = "c1") {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ReportPage childId={childId} />
    </QueryClientProvider>,
  );
}

describe("ReportPage", () => {
  it("shows the child's name, the figures, categories, lessons by category and earned badges", async () => {
    renderPage();
    expect(
      await screen.findByRole("heading", { level: 1, name: "Progress report for Mia" }),
    ).toBeInTheDocument();
    const glance = screen.getByRole("region", { name: "At a glance" });
    expect(within(glance).getByText("1 of 3")).toBeInTheDocument();
    expect(within(glance).getAllByText("1 of 2")).toHaveLength(2);

    const explored = screen.getByRole("region", { name: "Categories explored" });
    expect(within(explored).getByText("Explored")).toBeInTheDocument();
    expect(within(explored).getByText("Not tried yet")).toBeInTheDocument();

    const alphabet = screen.getByRole("table", { name: "Alphabet lessons" });
    const done = within(alphabet).getByRole("row", { name: /Letters A to C/ });
    expect(within(done).getByText("Completed")).toBeInTheDocument();
    expect(within(done).getByText("3 of 3 stars")).toBeInTheDocument();
    expect(within(done).getByText("20 November 2026")).toBeInTheDocument();
    const partway = within(alphabet).getByRole("row", { name: /Letters D to F/ });
    expect(within(partway).getByText("In progress")).toBeInTheDocument();

    const numbers = screen.getByRole("table", { name: "Numbers lessons" });
    expect(within(numbers).getByText("None yet")).toBeInTheDocument();

    const badges = screen.getByRole("table", { name: "Badges earned" });
    expect(within(badges).getByText("First lesson")).toBeInTheDocument();
    expect(within(badges).queryByText("Explorer")).not.toBeInTheDocument();
  });

  it("prints on request and hides the controls when printing", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    renderPage();
    const button = await screen.findByRole("button", { name: "Print this report" });
    expect(button.parentElement).toHaveClass("print:hidden");
    await userEvent.click(button);
    expect(print).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Back to the dashboard" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
  });

  it("says so kindly when the child is not found", async () => {
    renderPage("nope");
    expect(await screen.findByText("We could not find that child")).toBeInTheDocument();
  });

  it("offers Try again when part of the report fails", async () => {
    failProgress = 1;
    renderPage();
    const retry = await screen.findByRole("button", { name: /try again/i });
    await userEvent.click(retry);
    expect(await screen.findByRole("heading", { level: 1, name: /Mia/ })).toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const { container } = renderPage();
    await screen.findByRole("heading", { level: 1 });
    await waitFor(async () => expectNoA11yViolations(container));
  });
});

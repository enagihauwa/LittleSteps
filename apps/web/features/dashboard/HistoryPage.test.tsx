import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { HistoryPage } from "./HistoryPage";

vi.mock("@/services/apiClient", () => ({ apiClient: { get: vi.fn() } }));
const get = vi.mocked(apiClient.get);

const MIA = { id: "c1", nickname: "Mia", ageGroup: "AGE_3", avatarKey: "fox", createdAt: "x" };

const item = (n: number) => ({
  attemptId: `a${n}`,
  completedAt: "2026-11-20T10:00:00.000Z",
  stars: 3,
  hintsUsed: n % 2,
  retries: 2,
  activity: { id: `act${n}`, title: `Activity ${n}`, type: "MATCHING" },
  lessonTitle: "Letters A to C",
  categorySlug: "alphabet",
  categoryTitle: "Alphabet",
});
let total = 12;
let failNext = 0;

beforeEach(() => {
  total = 12;
  failNext = 0;
  get.mockReset().mockImplementation(((
    path: string,
    options?: { query?: Record<string, number> },
  ) => {
    if (path === "/children") return Promise.resolve([MIA]);
    if (path === "/children/c1/dashboard/history") {
      if (failNext-- > 0) {
        return Promise.reject(
          new ApiError({ kind: "http", status: 500, code: "INTERNAL_ERROR", message: "x" }),
        );
      }
      const { page = 1, pageSize = 10 } = options?.query ?? {};
      const first = (page - 1) * pageSize;
      const count = Math.max(0, Math.min(pageSize, total - first));
      const items = Array.from({ length: count }, (_, i) => item(first + i + 1));
      return Promise.resolve({ items, page, pageSize, total });
    }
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
      <HistoryPage childId={childId} />
    </QueryClientProvider>,
  );
}

describe("HistoryPage", () => {
  it("lists the first page with every column, in a table and a list for small screens", async () => {
    renderPage();
    expect(
      await screen.findByRole("heading", { level: 1, name: "Activity history for Mia" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("12 finished activities, newest first.")).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Finished activities for Mia" });
    expect(within(table).getAllByRole("row")).toHaveLength(11); // header + 10
    const row = within(table).getByRole("row", { name: /Activity 1 / });
    expect(within(row).getByText("20 November 2026")).toBeInTheDocument();
    expect(within(row).getByText("Letters A to C (Alphabet)")).toBeInTheDocument();
    expect(within(row).getByText("Matching")).toBeInTheDocument();
    expect(within(row).getByText("3 of 3 stars")).toBeInTheDocument();
    expect(within(row).getByText("1 hint, 2 second tries")).toBeInTheDocument();
    const list = screen.getByRole("list", { name: /as a list/ });
    expect(within(list).getAllByRole("listitem")).toHaveLength(10);
  });

  it("pages forwards and back, with the buttons disabled at the ends", async () => {
    renderPage();
    await screen.findByText("Page 1 of 2");
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(3); // header + 2
    expect(within(table).getByText("Activity 11")).toBeInTheDocument();
    expect(within(table).queryByText("Activity 1")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Previous page" }));
    expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
  });

  it("asks the API for the right page and size", async () => {
    renderPage();
    await screen.findByText("Page 1 of 2");
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    await screen.findByText("Page 2 of 2");
    expect(get).toHaveBeenCalledWith(
      "/children/c1/dashboard/history",
      expect.objectContaining({ query: { page: 2, pageSize: 10 } }),
    );
  });

  it("has a friendly empty state for a child with no finished activities", async () => {
    total = 0;
    renderPage();
    expect(await screen.findByText("Mia has not finished any activities yet")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("says so kindly when the child is not found", async () => {
    renderPage("nope");
    expect(await screen.findByText("We could not find that child")).toBeInTheDocument();
  });

  it("offers Try again when the history fails", async () => {
    failNext = 1;
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const { container } = renderPage();
    await screen.findByText("Page 1 of 2");
    await expectNoA11yViolations(container);
  });
});

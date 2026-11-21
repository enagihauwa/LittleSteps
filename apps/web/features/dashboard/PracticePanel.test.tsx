import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { PracticePanel } from "./PracticePanel";

vi.mock("@/services/apiClient", () => ({ apiClient: { get: vi.fn() } }));
const get = vi.mocked(apiClient.get);

const DISCLAIMER = "These ideas come from simple counts. They are not an assessment.";
const SUGGESTIONS = [
  {
    kind: "PLAY_AGAIN",
    categorySlug: "alphabet",
    categoryTitle: "Alphabet",
    lessonId: "l1",
    lessonTitle: "Letters A to C",
    reason: "Letters A to C has had a few hints. Playing it again could be fun.",
  },
  {
    kind: "FINISH_LESSON",
    categorySlug: "alphabet",
    categoryTitle: "Alphabet",
    lessonId: "l2",
    lessonTitle: "Letters D to F",
    reason: "Letters D to F is part of the way through.",
  },
  {
    kind: "TRY_CATEGORY",
    categorySlug: "numbers",
    categoryTitle: "Numbers",
    lessonId: null,
    lessonTitle: null,
    reason: "Numbers has not been tried yet.",
  },
];
let answer: () => Promise<unknown>;

beforeEach(() => {
  answer = () => Promise.resolve({ disclaimer: DISCLAIMER, suggestions: SUGGESTIONS });
  get.mockReset().mockImplementation((() => answer()) as never);
});
afterEach(() => vi.restoreAllMocks());

function renderPanel() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <main>
        <PracticePanel childId="c1" />
      </main>
    </QueryClientProvider>,
  );
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

describe("PracticePanel", () => {
  it("shows each idea with its reason and the not-an-assessment note", async () => {
    renderPanel();
    expect(
      await screen.findByRole("heading", { name: "Ideas for more practice" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Play again: Letters A to C")).toBeInTheDocument();
    expect(screen.getByText("Finish a lesson: Letters D to F")).toBeInTheDocument();
    expect(screen.getByText("Try something new: Numbers")).toBeInTheDocument();
    expect(screen.getByText("Numbers has not been tried yet.")).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
  });

  it("is hidden when there are no ideas", async () => {
    answer = () => Promise.resolve({ disclaimer: DISCLAIMER, suggestions: [] });
    const { container } = renderPanel();
    await vi.waitFor(() => expect(get).toHaveBeenCalled());
    await settle();
    expect(screen.queryByText("Ideas for more practice")).not.toBeInTheDocument();
    expect(screen.queryByText(DISCLAIMER)).not.toBeInTheDocument();
    expect(container.querySelector("main")).toBeEmptyDOMElement();
  });

  it("stays out of the way when the request fails", async () => {
    answer = () =>
      Promise.reject(
        new ApiError({ kind: "http", status: 500, code: "INTERNAL_ERROR", message: "x" }),
      );
    renderPanel();
    await vi.waitFor(() => expect(get).toHaveBeenCalled());
    await settle();
    expect(screen.queryByText("Ideas for more practice")).not.toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const { container } = renderPanel();
    await screen.findByText(DISCLAIMER);
    await expectNoA11yViolations(container);
  });
});

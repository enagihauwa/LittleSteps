import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";

import { ActiveChildProvider, useActiveChild } from "./ActiveChildProvider";
import { Avatar } from "./Avatar";

vi.mock("@/services/apiClient", () => ({ apiClient: { get: vi.fn() } }));
const notFound = vi.fn();
vi.mock("next/navigation", () => ({
  useParams: () => ({ childId: "c1" }),
  notFound: () => notFound(),
}));
const get = vi.mocked(apiClient.get);

/** A tiny stand-in screen that greets the active child. */
function Greeting() {
  const child = useActiveChild();
  return (
    <>
      <Avatar avatarKey={child.avatarKey} size={120} />
      <h1>Hi, {child.nickname}!</h1>
    </>
  );
}

function renderHome() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ActiveChildProvider>
        <Greeting />
      </ActiveChildProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  get.mockReset();
  notFound.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("ActiveChildProvider", () => {
  it("greets the verified child, with no account details on the page", async () => {
    get.mockResolvedValue({
      id: "c1",
      nickname: "Mia",
      ageGroup: "AGE_3",
      avatarKey: "fox",
      createdAt: "x",
    });
    renderHome();
    expect(await screen.findByRole("heading", { name: "Hi, Mia!" })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/children/c1", expect.anything());
    expect(document.body.textContent).not.toMatch(/@|password/i);
  });

  it("shows not-found for a child that is not this parent's (404)", async () => {
    get.mockRejectedValue(
      new ApiError({ kind: "http", status: 404, code: "NOT_FOUND", message: "x" }),
    );
    renderHome();
    await vi.waitFor(() => expect(notFound).toHaveBeenCalled());
  });
});

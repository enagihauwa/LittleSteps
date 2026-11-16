import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";

import { ParentFrame } from "./ParentFrame";
import { SessionWatcher } from "./SessionWatcher";

vi.mock("@/services/apiClient", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));
const push = vi.fn();
const replace = vi.fn();
let pathname = "/dashboard";
const router = { push, replace, back: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => pathname,
  useParams: () => ({}),
}));

const get = vi.mocked(apiClient.get);
const post = vi.mocked(apiClient.post);
const PARENT = {
  id: "1",
  email: "a@b.test",
  displayName: "Ada",
  breakReminderMinutes: 20,
  createdAt: "x",
};

function renderWith(
  ui: React.ReactElement,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return { client, ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>) };
}

beforeEach(() => {
  get.mockReset().mockResolvedValue(PARENT);
  post.mockReset().mockResolvedValue(undefined);
  push.mockReset();
  replace.mockReset();
  pathname = "/dashboard";
});

describe("SessionWatcher", () => {
  it("does nothing while the session is fine", async () => {
    renderWith(<SessionWatcher />);
    await waitFor(() => expect(get).toHaveBeenCalledWith("/me", expect.anything()));
    expect(replace).not.toHaveBeenCalled();
  });

  it("sends the parent to log in, with the way back, when the session has ended", async () => {
    pathname = "/settings";
    get.mockRejectedValue(
      new ApiError({ kind: "http", status: 401, code: "UNAUTHENTICATED", message: "x" }),
    );
    renderWith(<SessionWatcher />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login?returnTo=%2Fsettings"));
  });

  it("does not log anyone out because of a network error or a server error", async () => {
    get.mockRejectedValue(new ApiError({ kind: "network", status: 0, message: "x" }));
    renderWith(<SessionWatcher />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(replace).not.toHaveBeenCalled();
  });
});

describe("logging out from the account menu", () => {
  it("ends the session, forgets what was cached, and goes to the login page", async () => {
    const user = userEvent.setup();
    const { client } = renderWith(<ParentFrame>page</ParentFrame>);
    client.setQueryData(["secret"], "parent data");
    await user.click(screen.getByRole("button", { name: "Account" }));
    await user.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login"));
    expect(post).toHaveBeenCalledWith("/auth/logout");
    expect(client.getQueryData(["secret"])).toBeUndefined();
  });

  it("still leaves when the API cannot be reached", async () => {
    post.mockRejectedValue(new ApiError({ kind: "network", status: 0, message: "x" }));
    const user = userEvent.setup();
    renderWith(<ParentFrame>page</ParentFrame>);
    await user.click(screen.getByRole("button", { name: "Account" }));
    await user.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login"));
  });
});

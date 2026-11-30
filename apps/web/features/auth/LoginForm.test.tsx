import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { LoginForm } from "./LoginForm";

vi.mock("@/services/apiClient", () => ({ apiClient: { post: vi.fn() } }));
const push = vi.fn();
const replace = vi.fn();
let search = "";
const router = { push, replace };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(search),
}));

const post = vi.mocked(apiClient.post);
const apiError = (init: ConstructorParameters<typeof ApiError>[0]) => new ApiError(init);

function renderForm() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LoginForm />
    </QueryClientProvider>,
  );
}

async function submit(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText(/Email address/), "Ada@Example.com");
  await user.type(screen.getByLabelText(/^Password/), "my-password-1");
  await user.click(screen.getByRole("button", { name: "Log in" }));
}

beforeEach(() => {
  post.mockReset().mockResolvedValue({});
  push.mockReset();
  replace.mockReset();
  search = "";
});

describe("LoginForm", () => {
  it("has labelled fields that suit password managers, and a link to register", async () => {
    renderForm();
    expect(await screen.findByLabelText(/Email address/)).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("link", { name: "Create a parent account" })).toHaveAttribute(
      "href",
      "/register",
    );
  });

  it("an empty submit shows plain messages, focuses the first field and sends nothing", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(await screen.findByRole("button", { name: "Log in" }));
    expect(
      await screen.findByText("Enter a valid email address, like name@example.com"),
    ).toBeInTheDocument();
    expect(screen.getByText("Enter your password")).toBeInTheDocument();
    expect(screen.getByLabelText(/Email address/)).toHaveFocus();
    expect(post).not.toHaveBeenCalled();
  });

  it("logs in with a tidy email and goes to the dashboard", async () => {
    const user = userEvent.setup();
    renderForm();
    await submit(user);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"));
    expect(post).toHaveBeenCalledWith("/auth/login", {
      email: "ada@example.com",
      password: "my-password-1",
    });
  });

  it("goes back to where the parent was headed (returnTo), only if it is a safe path", async () => {
    search = "returnTo=%2Fsettings";
    post.mockRejectedValueOnce(apiError({ kind: "http", status: 401, message: "x" })); // silent refresh fails
    const user = userEvent.setup();
    renderForm();
    await submit(user);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/settings"));
  });

  it("ignores an unsafe returnTo", async () => {
    search = `returnTo=${encodeURIComponent("https://evil.example")}`;
    post.mockRejectedValueOnce(apiError({ kind: "http", status: 401, message: "x" }));
    const user = userEvent.setup();
    renderForm();
    await submit(user);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"));
  });

  it("wrong credentials: one clear message, nothing about which part was wrong", async () => {
    post.mockRejectedValue(
      apiError({ kind: "http", status: 401, code: "INVALID_CREDENTIALS", message: "x" }),
    );
    const user = userEvent.setup();
    renderForm();
    await submit(user);
    expect(await screen.findByText("Incorrect email or password")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("too many attempts: says to wait, in plain words", async () => {
    post.mockRejectedValue(
      apiError({ kind: "http", status: 429, code: "RATE_LIMITED", message: "x" }),
    );
    const user = userEvent.setup();
    renderForm();
    await submit(user);
    expect(await screen.findByText("Too many tries")).toBeInTheDocument();
  });

  it("a network failure is explained", async () => {
    post.mockRejectedValue(apiError({ kind: "network", status: 0, message: "x" }));
    const user = userEvent.setup();
    renderForm();
    await submit(user);
    expect(await screen.findByText("We could not reach LittleSteps")).toBeInTheDocument();
  });

  it("does not submit twice when pressed twice", async () => {
    post.mockImplementation(() => new Promise(() => undefined));
    const user = userEvent.setup();
    renderForm();
    await submit(user);
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(post).toHaveBeenCalledTimes(1);
  });

  describe("arriving from a protected page (expired session)", () => {
    it("quietly renews the session and carries on, without showing the form", async () => {
      search = "returnTo=%2Fsettings";
      renderForm();
      expect(screen.getByText("Checking your session")).toBeInTheDocument();
      await waitFor(() => expect(replace).toHaveBeenCalledWith("/settings"));
      expect(post).toHaveBeenCalledWith("/auth/refresh", undefined, { timeoutMs: 3000 });
    });

    it("shows the form when the session cannot be renewed", async () => {
      search = "returnTo=%2Fsettings";
      post.mockRejectedValueOnce(apiError({ kind: "http", status: 401, message: "x" }));
      renderForm();
      expect(await screen.findByLabelText(/Email address/)).toBeInTheDocument();
      expect(replace).not.toHaveBeenCalled();
    });

    it("renews only once even if the effect runs twice (a refresh token works once)", async () => {
      search = "returnTo=%2Fsettings";
      const client = new QueryClient();
      render(
        <StrictMode>
          <QueryClientProvider client={client}>
            <LoginForm />
          </QueryClientProvider>
        </StrictMode>,
      );
      await waitFor(() => expect(replace).toHaveBeenCalledWith("/settings"));
      expect(post).toHaveBeenCalledTimes(1);
    });

    it("does not try to renew when there is no returnTo (a plain visit to the login page)", async () => {
      renderForm();
      await screen.findByLabelText(/Email address/);
      expect(post).not.toHaveBeenCalled();
    });
  });

  it("has no accessibility violations, with and without an error", async () => {
    post.mockRejectedValue(
      apiError({ kind: "http", status: 401, code: "INVALID_CREDENTIALS", message: "x" }),
    );
    const user = userEvent.setup();
    const { container } = renderForm();
    await screen.findByLabelText(/Email address/);
    await expectNoA11yViolations(container);
    await submit(user);
    await screen.findByText("Incorrect email or password");
    await expectNoA11yViolations(container);
  });
});

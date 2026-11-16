import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { ForgotPasswordForm } from "./ForgotPasswordForm";
import { ResetPasswordForm } from "./ResetPasswordForm";

vi.mock("@/services/apiClient", () => ({ apiClient: { post: vi.fn() } }));
const post = vi.mocked(apiClient.post);
const TOKEN = "t".repeat(43);

function renderIt(ui: React.ReactElement, strict = false) {
  const tree = <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>;
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

beforeEach(() => {
  post.mockReset().mockResolvedValue(undefined);
  window.history.replaceState(null, "", "/");
});

describe("ForgotPasswordForm", () => {
  it("asks for an email and shows a neutral confirmation", async () => {
    const user = userEvent.setup();
    const { container } = renderIt(<ForgotPasswordForm />);
    await user.type(screen.getByLabelText(/Email address/), "Ada@Example.com");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByText("Check your email")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/auth/password-reset/request", { email: "ada@example.com" });
    expect(screen.getByText(/If that address has a LittleSteps account/)).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it("checks the email first and sends nothing when it is empty", async () => {
    const user = userEvent.setup();
    renderIt(<ForgotPasswordForm />);
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByText(/Enter a valid email address/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("explains a network failure", async () => {
    post.mockRejectedValue(new ApiError({ kind: "network", status: 0, message: "x" }));
    const user = userEvent.setup();
    renderIt(<ForgotPasswordForm />);
    await user.type(screen.getByLabelText(/Email address/), "a@b.test");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByText("We could not reach LittleSteps")).toBeInTheDocument();
  });
});

describe("ResetPasswordForm", () => {
  const open = (hash: string) => window.history.replaceState(null, "", `/reset-password${hash}`);

  it("takes the token from the link, removes it from the address, and changes the password", async () => {
    open(`#token=${TOKEN}`);
    const user = userEvent.setup();
    renderIt(<ResetPasswordForm />, true);
    await user.type(await screen.findByLabelText(/New password/), "purple-giraffe-eats-pancakes");
    expect(window.location.hash).toBe("");
    expect(window.location.pathname).toBe("/reset-password");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Your password has been changed")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/auth/password-reset/confirm", {
      token: TOKEN,
      newPassword: "purple-giraffe-eats-pancakes",
    });
    expect(screen.getByRole("link", { name: "Go to log in" })).toHaveAttribute("href", "/login");
  });

  it("rejects a weak password before sending anything", async () => {
    open(`#token=${TOKEN}`);
    const user = userEvent.setup();
    renderIt(<ResetPasswordForm />);
    await user.type(await screen.findByLabelText(/New password/), "short");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("shows the recovery path when the address has no token", async () => {
    renderIt(<ResetPasswordForm />);
    expect(await screen.findByText("This reset link does not work")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Send me a new link" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });

  it("shows the recovery path when the server says the link is invalid or expired", async () => {
    open(`#token=${TOKEN}`);
    post.mockRejectedValue(
      new ApiError({
        kind: "http",
        status: 400,
        code: "VALIDATION_FAILED",
        message: "x",
        details: [{ field: "token", message: "This reset link is not valid" }],
      }),
    );
    const user = userEvent.setup();
    const { container } = renderIt(<ResetPasswordForm />);
    await user.type(await screen.findByLabelText(/New password/), "purple-giraffe-eats-pancakes");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("This reset link does not work")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Send me a new link" })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it("keeps the form and explains when the failure is only the network", async () => {
    open(`#token=${TOKEN}`);
    post.mockRejectedValue(new ApiError({ kind: "network", status: 0, message: "x" }));
    const user = userEvent.setup();
    renderIt(<ResetPasswordForm />);
    await user.type(await screen.findByLabelText(/New password/), "purple-giraffe-eats-pancakes");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(screen.getByText("We could not reach LittleSteps")).toBeVisible());
    expect(screen.getByLabelText(/New password/)).toBeInTheDocument();
  });
});

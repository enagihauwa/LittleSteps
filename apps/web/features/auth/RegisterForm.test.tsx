import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AnnouncerProvider } from "@/components/shared/Announcer";
import { AFTER_REGISTER_ROUTE, ROUTES } from "@/lib/routes";
import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { RegisterForm } from "./RegisterForm";

vi.mock("@/services/apiClient", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const get = vi.mocked(apiClient.get);
const post = vi.mocked(apiClient.post);
const VERSIONS = { privacyNoticeVersion: "2026-11-16", termsVersion: "2026-11-16" };
const PASSWORD = "purple-giraffe-eats-pancakes";

function renderForm() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AnnouncerProvider>
        <RegisterForm />
      </AnnouncerProvider>
    </QueryClientProvider>,
  );
}

async function fillAndSubmit(
  user: ReturnType<typeof userEvent.setup>,
  over: { consent?: boolean } = {},
) {
  await user.type(await screen.findByLabelText(/Your name/), "  Ada Lovelace ");
  await user.type(screen.getByLabelText(/Email address/), "Ada@Example.com");
  await user.type(screen.getByLabelText(/^Password/), PASSWORD);
  if (over.consent !== false) await user.click(screen.getByRole("checkbox"));
  await user.click(screen.getByRole("button", { name: "Create account" }));
}

beforeEach(() => {
  get.mockReset().mockResolvedValue(VERSIONS);
  post.mockReset().mockResolvedValue({});
  push.mockReset();
});

describe("RegisterForm", () => {
  it("has labelled, required fields that suit password managers", async () => {
    renderForm();
    expect(await screen.findByLabelText(/Your name/)).toHaveAttribute("autocomplete", "name");
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByLabelText(/^Password/)).not.toHaveAttribute("onpaste");
    expect(screen.getByRole("checkbox")).toBeRequired();
  });

  it("links to the privacy notice and the terms", async () => {
    renderForm();
    expect(await screen.findByRole("link", { name: "privacy notice" })).toHaveAttribute(
      "href",
      ROUTES.privacy,
    );
    expect(screen.getByRole("link", { name: "terms" })).toHaveAttribute("href", ROUTES.terms);
  });

  it("an empty submit shows plain messages next to the fields, focuses the first, and sends nothing", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(await screen.findByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Enter your name")).toBeInTheDocument();
    expect(
      screen.getByText("Enter a valid email address, like name@example.com"),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(4);
    expect(screen.getByLabelText(/Your name/)).toHaveFocus();
    expect(post).not.toHaveBeenCalled();
  });

  it("refuses a common password and says why", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.type(await screen.findByLabelText(/^Password/), "password123");
    await user.tab();
    expect(await screen.findByText(/too common/)).toBeInTheDocument();
  });

  it("needs the consent tick", async () => {
    const user = userEvent.setup();
    renderForm();
    await fillAndSubmit(user, { consent: false });
    expect(await screen.findByText(/confirm you are the parent or guardian/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("registers with the current policy versions and tidy values, then moves on", async () => {
    const user = userEvent.setup();
    renderForm();
    await fillAndSubmit(user);
    await waitFor(() => expect(push).toHaveBeenCalledWith(AFTER_REGISTER_ROUTE));
    expect(post).toHaveBeenCalledWith("/auth/register", {
      email: "ada@example.com",
      password: PASSWORD,
      displayName: "Ada Lovelace",
      consent: { ...VERSIONS, parentalConsent: true },
    });
  });

  it("does not submit twice when pressed twice", async () => {
    post.mockImplementation(() => new Promise(() => undefined));
    const user = userEvent.setup();
    renderForm();
    await fillAndSubmit(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("an existing email shows a kind message with a log-in link, not a field error", async () => {
    post.mockRejectedValue(
      new ApiError({ kind: "http", status: 409, code: "CONFLICT", message: "x" }),
    );
    const user = userEvent.setup();
    renderForm();
    await fillAndSubmit(user);
    const title = await screen.findByText(/could not create an account with those details/i);
    expect(title.closest('[role="alert"]')).toHaveTextContent("log in");
    expect(screen.getAllByRole("link", { name: "log in" })[0]).toHaveAttribute(
      "href",
      ROUTES.login,
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("server field errors appear beside the field and move focus there", async () => {
    post.mockRejectedValue(
      new ApiError({
        kind: "http",
        status: 400,
        code: "VALIDATION_FAILED",
        message: "x",
        details: [
          { field: "email", message: "Enter a valid email address, like name@example.com" },
        ],
      }),
    );
    const user = userEvent.setup();
    renderForm();
    await fillAndSubmit(user);
    expect(await screen.findByText(/Enter a valid email address/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/Email address/)).toHaveFocus());
  });

  it("when the policies changed it says so and fetches the new versions", async () => {
    post.mockRejectedValue(
      new ApiError({
        kind: "http",
        status: 400,
        code: "VALIDATION_FAILED",
        message: "x",
        details: [{ field: "consent.termsVersion", message: "updated" }],
      }),
    );
    const user = userEvent.setup();
    renderForm();
    await fillAndSubmit(user);
    expect(await screen.findByText("Our policies were updated")).toBeInTheDocument();
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it("a network failure is explained in plain words", async () => {
    post.mockRejectedValue(new ApiError({ kind: "network", status: 0, message: "x" }));
    const user = userEvent.setup();
    renderForm();
    await fillAndSubmit(user);
    expect(await screen.findByText("We could not reach LittleSteps")).toBeInTheDocument();
  });

  it("if the policy versions cannot be loaded it offers Try again", async () => {
    get.mockRejectedValueOnce(new ApiError({ kind: "network", status: 0, message: "x" }));
    const user = userEvent.setup();
    renderForm();
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText(/Your name/)).toBeInTheDocument();
  });

  it("works with the keyboard alone", async () => {
    const user = userEvent.setup();
    renderForm();
    await screen.findByLabelText(/Your name/);
    await user.tab();
    await user.keyboard("Ada Lovelace");
    await user.tab();
    await user.keyboard("ada@example.com");
    await user.tab();
    await user.keyboard(PASSWORD);
    await user.tab(); // password show/hide button
    await user.tab(); // consent checkbox
    expect(screen.getByRole("checkbox")).toHaveFocus();
    await user.keyboard(" ");
    await user.tab(); // privacy link
    await user.tab(); // terms link
    await user.tab(); // submit
    await user.keyboard("{Enter}");
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  });

  it("has no accessibility violations, with and without errors showing", async () => {
    const user = userEvent.setup();
    const { container } = renderForm();
    await screen.findByLabelText(/Your name/);
    await expectNoA11yViolations(container);
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await screen.findByText("Enter your name");
    await expectNoA11yViolations(container);
  });
});

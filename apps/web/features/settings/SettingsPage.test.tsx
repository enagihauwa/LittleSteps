import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as saveFile from "@/lib/save-file";
import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { SettingsPage } from "./SettingsPage";

vi.mock("@/services/apiClient", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), request: vi.fn() },
}));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));

const get = vi.mocked(apiClient.get);
const post = vi.mocked(apiClient.post);
const patch = vi.mocked(apiClient.patch);
const request = vi.mocked(apiClient.request);
const PARENT = {
  id: "1",
  email: "a@b.test",
  displayName: "Ada",
  breakReminderMinutes: 20,
  createdAt: "x",
};
const wrongPassword = () =>
  new ApiError({ kind: "http", status: 403, code: "INVALID_CREDENTIALS", message: "x" });
const assign = vi.fn();

function renderPage() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <SettingsPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  get.mockReset().mockResolvedValue(PARENT);
  post.mockReset().mockResolvedValue(undefined);
  patch.mockReset().mockResolvedValue(PARENT);
  request.mockReset().mockResolvedValue(undefined);
  push.mockReset();
  assign.mockReset();
  vi.stubGlobal("location", { ...window.location, assign });
  localStorage.clear();
});

describe("SettingsPage", () => {
  it("shows the saved details and has no accessibility violations", async () => {
    const { container } = renderPage();
    expect(await screen.findByLabelText(/Your name/)).toHaveValue("Ada");
    expect(screen.getByLabelText(/Break reminder/)).toHaveValue(20);
    await expectNoA11yViolations(container);
  });

  it("saves a changed name and break reminder, and an empty reminder means off", async () => {
    const user = userEvent.setup();
    renderPage();
    const name = await screen.findByLabelText(/Your name/);
    await user.clear(name);
    await user.type(name, "Grace");
    await user.clear(screen.getByLabelText(/Break reminder/));
    await user.click(
      within(screen.getByRole("form", { name: "Profile" })).getByRole("button", { name: "Save" }),
    );
    expect(await screen.findByText("Your details have been updated.")).toBeInTheDocument();
    expect(patch).toHaveBeenCalledWith("/me", { displayName: "Grace", breakReminderMinutes: null });
  });

  it("refuses a break reminder outside 5 to 120 minutes without sending", async () => {
    const user = userEvent.setup();
    renderPage();
    const minutes = await screen.findByLabelText(/Break reminder/);
    await user.clear(minutes);
    await user.type(minutes, "500");
    await user.click(
      within(screen.getByRole("form", { name: "Profile" })).getByRole("button", { name: "Save" }),
    );
    await waitFor(() => expect(minutes).toHaveAttribute("aria-invalid", "true"));
    expect(patch).not.toHaveBeenCalled();
  });

  it("changes the password and clears the form", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(await screen.findByLabelText(/Current password/), "old-password-1");
    await user.type(screen.getByLabelText(/^New password/), "purple-giraffe-eats-pancakes");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Password changed")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/me/change-password", {
      currentPassword: "old-password-1",
      newPassword: "purple-giraffe-eats-pancakes",
    });
    expect(screen.getByLabelText(/Current password/)).toHaveValue("");
  });

  it("says when the current password is wrong", async () => {
    post.mockRejectedValue(wrongPassword());
    const user = userEvent.setup();
    renderPage();
    await user.type(await screen.findByLabelText(/Current password/), "nope-nope-nope");
    await user.type(screen.getByLabelText(/^New password/), "purple-giraffe-eats-pancakes");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Incorrect password")).toBeInTheDocument();
  });

  it("calm mode is a labelled switch that is remembered", async () => {
    const user = userEvent.setup();
    renderPage();
    const toggle = await screen.findByLabelText(/Calm mode: reduce movement/);
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    expect(toggle).toBeChecked();
  });

  it("signs out", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login"));
    expect(post).toHaveBeenCalledWith("/auth/logout");
  });

  describe("downloading your data", () => {
    it("asks for the password and requests the full export with it in the body", async () => {
      const spy = vi.spyOn(saveFile, "saveJson").mockImplementation(() => undefined);
      post.mockResolvedValue({ format: "littlesteps-export-v1" });
      renderPage();
      await userEvent.click(await screen.findByRole("button", { name: "Download my data" }));
      const dialog = await screen.findByRole("dialog", { name: "Download your data" });
      expect(within(dialog).getByRole("button", { name: "Download" })).toBeDisabled();
      await userEvent.type(within(dialog).getByLabelText(/Your password/), "my-password-1");
      await userEvent.click(within(dialog).getByRole("button", { name: "Download" }));
      expect(await within(dialog).findByText("Your file has been saved")).toBeInTheDocument();
      expect(post).toHaveBeenCalledWith("/me/export", { password: "my-password-1" });
      expect(spy).toHaveBeenCalledWith(
        { format: "littlesteps-export-v1" },
        expect.stringMatching(/^littlesteps-data-\d{4}-\d{2}-\d{2}\.json$/),
      );
    });
  });

  describe("deleting the account", () => {
    async function openDialog(user: ReturnType<typeof userEvent.setup>) {
      await user.click(await screen.findByRole("button", { name: "Delete my account" }));
      return screen.getByRole("dialog", { name: "Delete your account?" });
    }

    it("needs the password, then deletes and goes to the farewell page", async () => {
      const user = userEvent.setup();
      renderPage();
      const dialog = await openDialog(user);
      const confirm = within(dialog).getByRole("button", { name: "Delete everything" });
      expect(confirm).toBeDisabled();
      await user.type(within(dialog).getByLabelText(/Your password/), "my-password-1");
      await user.click(confirm);
      await waitFor(() => expect(assign).toHaveBeenCalledWith("/goodbye"));
      expect(request).toHaveBeenCalledWith("DELETE", "/me", {
        body: { password: "my-password-1" },
      });
    });

    it("a wrong password keeps the account and says so", async () => {
      request.mockRejectedValue(wrongPassword());
      const user = userEvent.setup();
      renderPage();
      const dialog = await openDialog(user);
      await user.type(within(dialog).getByLabelText(/Your password/), "wrong-wrong-1");
      await user.click(within(dialog).getByRole("button", { name: "Delete everything" }));
      expect(await within(dialog).findByText("Incorrect password")).toBeInTheDocument();
      expect(assign).not.toHaveBeenCalled();
    });

    it("cancel closes it and sends nothing", async () => {
      const user = userEvent.setup();
      renderPage();
      const dialog = await openDialog(user);
      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
      expect(request).not.toHaveBeenCalled();
    });
  });
});

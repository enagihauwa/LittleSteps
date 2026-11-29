import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as saveFile from "@/lib/save-file";
import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { ChildrenPage } from "./ChildrenPage";

vi.mock("@/services/apiClient", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), request: vi.fn() },
}));

const get = vi.mocked(apiClient.get);
const post = vi.mocked(apiClient.post);
const patch = vi.mocked(apiClient.patch);
const request = vi.mocked(apiClient.request);

const kid = (n: number, over: object = {}) => ({
  id: `id-${n}`,
  nickname: `Kid ${n}`,
  ageGroup: "AGE_3",
  avatarKey: "fox",
  createdAt: "x",
  ...over,
});
const conflict = () => new ApiError({ kind: "http", status: 409, code: "CONFLICT", message: "x" });
const wrongPassword = () =>
  new ApiError({ kind: "http", status: 403, code: "INVALID_CREDENTIALS", message: "x" });

function renderPage() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ChildrenPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  get.mockReset().mockResolvedValue([kid(1), kid(2, { ageGroup: "AGE_5", avatarKey: "owl" })]);
  post.mockReset().mockResolvedValue({});
  patch.mockReset().mockResolvedValue({});
  request.mockReset().mockResolvedValue(undefined);
});

describe("ChildrenPage", () => {
  it("lists the children with age and a Start playing link, and passes axe", async () => {
    const { container } = renderPage();
    expect(await screen.findByText("Kid 1")).toBeInTheDocument();
    expect(screen.getByText("5 years")).toBeInTheDocument();
    const links = screen.getAllByRole("link", { name: "Start playing" });
    expect(links[0]).toHaveAttribute("href", "/play/id-1");
    await expectNoA11yViolations(container);
  });

  it("asks a parent with no children to add the first one", async () => {
    get.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText("Add your first child")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add a child" }));
    expect(screen.getByRole("dialog", { name: "Add a child" })).toBeInTheDocument();
  });

  describe("adding", () => {
    async function openAdd(user: ReturnType<typeof userEvent.setup>) {
      await user.click(await screen.findByRole("button", { name: "Add a child" }));
      return screen.getByRole("dialog", { name: "Add a child" });
    }

    it("creates a child with a chosen avatar and refreshes the list", async () => {
      const user = userEvent.setup();
      renderPage();
      const dialog = await openAdd(user);
      await user.type(within(dialog).getByLabelText(/Nickname/), "Mia");
      await user.selectOptions(within(dialog).getByLabelText(/Age/), "AGE_4");
      await user.click(within(dialog).getByRole("radio", { name: /Owl/ }));
      await user.click(within(dialog).getByRole("button", { name: "Add child" }));
      await waitFor(() =>
        expect(post).toHaveBeenCalledWith("/children", {
          nickname: "Mia",
          ageGroup: "AGE_4",
          avatarKey: "owl",
        }),
      );
      await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    });

    it("shows messages beside the fields and sends nothing when they are empty", async () => {
      const user = userEvent.setup();
      renderPage();
      const dialog = await openAdd(user);
      await user.click(within(dialog).getByRole("button", { name: "Add child" }));
      expect(await within(dialog).findByText("Enter a nickname")).toBeInTheDocument();
      const alerts = within(dialog)
        .getAllByRole("alert")
        .map((a) => a.textContent);
      expect(alerts).toEqual(["Enter a nickname", "Choose an age group", "Choose an avatar"]);
      expect(post).not.toHaveBeenCalled();
    });

    it("says when the nickname is already used", async () => {
      post.mockRejectedValue(conflict());
      const user = userEvent.setup();
      renderPage();
      const dialog = await openAdd(user);
      await user.type(within(dialog).getByLabelText(/Nickname/), "Kid 1");
      await user.selectOptions(within(dialog).getByLabelText(/Age/), "AGE_3");
      await user.click(within(dialog).getByRole("radio", { name: /Fox/ }));
      await user.click(within(dialog).getByRole("button", { name: "Add child" }));
      expect(
        await within(dialog).findByText("You already have a child with this nickname"),
      ).toBeInTheDocument();
    });

    it("at the limit, the add button is off and says why", async () => {
      get.mockResolvedValue(Array.from({ length: 6 }, (_, i) => kid(i + 1)));
      renderPage();
      expect(await screen.findByRole("button", { name: "Add a child" })).toBeDisabled();
      expect(screen.getByText(/up to 6 profiles/)).toBeInTheDocument();
    });
  });

  it("edits a child with their details filled in", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit Kid 2" }));
    const dialog = screen.getByRole("dialog", { name: "Edit profile" });
    expect(within(dialog).getByLabelText(/Nickname/)).toHaveValue("Kid 2");
    expect(within(dialog).getByRole("radio", { name: /Owl/ })).toBeChecked();
    const nickname = within(dialog).getByLabelText(/Nickname/);
    await user.clear(nickname);
    await user.type(nickname, "Leo");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith("/children/id-2", {
        nickname: "Leo",
        ageGroup: "AGE_5",
        avatarKey: "owl",
      }),
    );
  });

  describe("downloading a child's data", () => {
    it("requests that child's export with the password and names the file after them", async () => {
      const spy = vi.spyOn(saveFile, "saveJson").mockImplementation(() => undefined);
      post.mockResolvedValue({ format: "littlesteps-export-v1" });
      renderPage();
      await userEvent.click(await screen.findByRole("button", { name: "Download data for Kid 2" }));
      const dialog = await screen.findByRole("dialog", { name: "Download Kid 2's data" });
      await userEvent.type(within(dialog).getByLabelText(/Your password/), "my-password-1");
      await userEvent.click(within(dialog).getByRole("button", { name: "Download" }));
      expect(await within(dialog).findByText("Your file has been saved")).toBeInTheDocument();
      expect(post).toHaveBeenCalledWith("/children/id-2/export", { password: "my-password-1" });
      expect(spy).toHaveBeenCalledWith(
        { format: "littlesteps-export-v1" },
        expect.stringMatching(/^littlesteps-kid-2-\d{4}-\d{2}-\d{2}\.json$/),
      );
    });

    it("a wrong password is shown and nothing is saved", async () => {
      const spy = vi.spyOn(saveFile, "saveJson").mockImplementation(() => undefined);
      post.mockRejectedValue(wrongPassword());
      renderPage();
      await userEvent.click(await screen.findByRole("button", { name: "Download data for Kid 1" }));
      const dialog = await screen.findByRole("dialog");
      await userEvent.type(within(dialog).getByLabelText(/Your password/), "nope");
      await userEvent.click(within(dialog).getByRole("button", { name: "Download" }));
      expect(await within(dialog).findByText("Incorrect password")).toBeInTheDocument();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe("deleting", () => {
    async function openDelete(user: ReturnType<typeof userEvent.setup>) {
      await user.click(await screen.findByRole("button", { name: "Delete Kid 1" }));
      return screen.getByRole("dialog", { name: "Delete Kid 1?" });
    }

    it("needs the password, then deletes and refreshes the list", async () => {
      const user = userEvent.setup();
      renderPage();
      const dialog = await openDelete(user);
      const confirm = within(dialog).getByRole("button", { name: "Delete profile" });
      expect(confirm).toBeDisabled();
      await user.type(within(dialog).getByLabelText(/Your password/), "my-password-1");
      await user.click(confirm);
      await waitFor(() =>
        expect(request).toHaveBeenCalledWith("DELETE", "/children/id-1", {
          body: { password: "my-password-1" },
        }),
      );
      await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    });

    it("a wrong password keeps the profile and says so", async () => {
      request.mockRejectedValue(wrongPassword());
      const user = userEvent.setup();
      renderPage();
      const dialog = await openDelete(user);
      await user.type(within(dialog).getByLabelText(/Your password/), "wrong-wrong-1");
      await user.click(within(dialog).getByRole("button", { name: "Delete profile" }));
      expect(await within(dialog).findByText("Incorrect password")).toBeInTheDocument();
      expect(get).toHaveBeenCalledTimes(1);
    });
  });
});

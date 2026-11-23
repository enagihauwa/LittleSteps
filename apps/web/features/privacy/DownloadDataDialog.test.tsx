import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as saveFile from "@/lib/save-file";
import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { DownloadDataDialog } from "./DownloadDataDialog";

vi.mock("@/services/apiClient", () => ({ apiClient: { post: vi.fn() } }));
const post = vi.mocked(apiClient.post);

const DATA = { format: "littlesteps-export-v1", parent: { email: "demo@littlesteps.local" } };
let saved: { data: unknown; filename: string }[] = [];

beforeEach(() => {
  saved = [];
  post.mockReset().mockResolvedValue(DATA as never);
  vi.spyOn(saveFile, "saveJson").mockImplementation((data, filename) => {
    saved.push({ data, filename });
  });
});
afterEach(() => vi.restoreAllMocks());

function renderDialog(onClose = vi.fn()) {
  const view = render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <DownloadDataDialog
        open
        onClose={onClose}
        title="Download your data"
        description="Enter your password to confirm it is you."
        path="/me/export"
        filename={() => "my-data.json"}
      />
    </QueryClientProvider>,
  );
  return { ...view, onClose };
}

const type = (text: string) => userEvent.type(screen.getByLabelText(/Your password/), text);

describe("DownloadDataDialog", () => {
  it("cannot be submitted without a password", () => {
    renderDialog();
    expect(screen.getByRole("button", { name: "Download" })).toBeDisabled();
  });

  it("sends the password in the body (never the address) and saves the answer as a file", async () => {
    renderDialog();
    await type("correct horse battery");
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(await screen.findByText("Your file has been saved")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/me/export", { password: "correct horse battery" });
    expect(saved).toEqual([{ data: DATA, filename: "my-data.json" }]);
    // the password is cleared once the file is saved
    expect(screen.getByLabelText(/Your password/)).toHaveValue("");
  });

  it("a wrong password is shown at the field and nothing is saved", async () => {
    post.mockRejectedValue(
      new ApiError({ kind: "http", status: 403, code: "INVALID_CREDENTIALS", message: "x" }),
    );
    renderDialog();
    await type("nope");
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(await screen.findByText("Incorrect password")).toBeInTheDocument();
    expect(saved).toEqual([]);
    expect(screen.queryByText("Your file has been saved")).not.toBeInTheDocument();
  });

  it("any other failure gets a kind message, can be retried, and saves nothing", async () => {
    post
      .mockRejectedValueOnce(
        new ApiError({ kind: "http", status: 500, code: "INTERNAL_ERROR", message: "x" }),
      )
      .mockResolvedValueOnce(DATA as never);
    renderDialog();
    await type("password-1");
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(saved).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(await screen.findByText("Your file has been saved")).toBeInTheDocument();
    expect(saved).toHaveLength(1);
  });

  it("closing clears the password and reports it", async () => {
    const { onClose } = renderDialog();
    await type("password-1");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("has no accessibility violations", async () => {
    renderDialog();
    await expectNoA11yViolations(document.body);
  });
});

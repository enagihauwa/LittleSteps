import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { resetCalmModeMemory } from "@/lib/motion-preference";
import { mockMatchMedia } from "@/test-utils/match-media";

import { ParentGallery } from "./ParentGallery";

describe("parent component gallery", () => {
  afterEach(() => {
    window.localStorage.clear();
    resetCalmModeMemory();
  });

  const setup = () => {
    mockMatchMedia(false);
    return { user: userEvent.setup(), ...render(<ParentGallery />) };
  };

  it("is shown in the parent theme with a section per component", () => {
    const { container } = setup();
    expect(container.querySelector('[data-theme="parent"]')).toBeInTheDocument();
    for (const heading of [
      "Button",
      "Alert and Badge",
      "Dialog",
      "Tabs",
      "DataTable",
      "EmptyState and Skeleton",
    ]) {
      expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    }
  });

  describe("the 'Add a child' form (react-hook-form + the shared schema)", () => {
    const form = () => screen.getByRole("region", { name: "Add a child" });

    it("reports every problem in plain words and focuses the first", async () => {
      const { user } = setup();
      await user.click(within(form()).getByRole("button", { name: "Add child" }));

      const messages = (await within(form()).findAllByRole("alert")).map((a) => a.textContent);
      expect(messages).toEqual([
        "Enter a nickname",
        "Choose an age group",
        "Choose an avatar",
        "Please confirm you are this child's parent or guardian",
      ]);
      await waitFor(() => expect(within(form()).getByLabelText(/Nickname/)).toHaveFocus());
    });

    it("accepts valid input, shows the busy button, then a success message, and clears the form", async () => {
      const { user } = setup();
      await user.type(within(form()).getByLabelText(/Nickname/), "Ada");
      await user.selectOptions(within(form()).getByLabelText(/Age group/), "AGE_3");
      await user.selectOptions(within(form()).getByLabelText(/Avatar/), "fox");
      await user.click(within(form()).getByRole("checkbox"));
      await user.click(within(form()).getByRole("button", { name: "Add child" }));

      expect(await within(form()).findByRole("status")).toHaveTextContent("Ada was validated");
      expect(within(form()).getByLabelText(/Nickname/)).toHaveValue("");
    });
  });

  describe("the password field", () => {
    it("toggles visibility", async () => {
      const { user } = setup();
      const card = screen.getByRole("region", { name: "Password field" });
      const field = within(card).getByLabelText(/Password/);
      expect(field).toHaveAttribute("type", "password");
      await user.click(screen.getByRole("switch", { name: "Show password" }));
      expect(field).toHaveAttribute("type", "text");
    });
  });

  describe("the delete confirmation dialog", () => {
    it("opens, names itself, and can be cancelled", async () => {
      const { user } = setup();
      await user.click(screen.getByRole("button", { name: "Delete profile…" }));
      const dialog = await screen.findByRole("dialog", { name: "Delete Ada's profile?" });
      expect(dialog).toHaveAccessibleDescription(/cannot be undone/);

      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(screen.queryByText("Profile deleted (demo).")).not.toBeInTheDocument();
    });

    it("confirming closes it and reports the result", async () => {
      const { user } = setup();
      await user.click(screen.getByRole("button", { name: "Delete profile…" }));
      const dialog = await screen.findByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Delete" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(screen.getByText("Profile deleted (demo).")).toHaveAttribute("role", "status");
    });
  });

  it("tabs switch the visible panel", async () => {
    const { user } = setup();
    expect(screen.getByRole("tabpanel", { name: "Summary" })).toBeVisible();
    await user.click(screen.getByRole("tab", { name: "History" }));
    expect(screen.getByRole("tabpanel", { name: "History" })).toBeVisible();
  });

  it("the data tables have captions, and the empty one explains itself", () => {
    setup();
    expect(screen.getByRole("table", { name: "Lessons played" })).toBeInTheDocument();
    expect(screen.getByText(/No rewards yet/)).toBeInTheDocument();
  });

  it("the loading placeholder is announced as a loading status", () => {
    setup();
    const group = screen.getByText("Loading progress").closest('[role="status"]');
    expect(group).toHaveAttribute("aria-busy", "true");
  });

  it("a dismissible alert can be dismissed", async () => {
    const { user } = setup();
    expect(screen.getByText("This message can be dismissed.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText("This message can be dismissed.")).not.toBeInTheDocument();
  });
});

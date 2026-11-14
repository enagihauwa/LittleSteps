import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Dialog } from "./Dialog";

/**
 * jsdom cannot simulate the browser's focus trap or inert background (see the polyfill note in
 * vitest.setup.ts); those are verified in a real browser. These tests cover the component logic.
 */
const nativeDialog = (container: HTMLElement): HTMLDialogElement =>
  container.querySelector("dialog") as HTMLDialogElement;

describe("Dialog", () => {
  it("is closed by default: not exposed and children are not rendered", () => {
    const { container } = render(
      <Dialog open={false} onClose={() => undefined} title="Delete profile?">
        <p>secret body</p>
      </Dialog>,
    );
    expect(nativeDialog(container)).not.toHaveAttribute("open");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("secret body")).not.toBeInTheDocument();
  });

  it("opens as a modal dialog named by its title", () => {
    render(
      <Dialog open onClose={() => undefined} title="Delete profile?">
        <p>body</p>
      </Dialog>,
    );
    expect(screen.getByRole("dialog", { name: "Delete profile?" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Delete profile?" })).toBeInTheDocument();
  });

  it("is described by its description when given", () => {
    render(
      <Dialog
        open
        onClose={() => undefined}
        title="Delete?"
        description="This cannot be undone."
      />,
    );
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription("This cannot be undone.");
  });

  it("has no description wiring when there is none", () => {
    render(<Dialog open onClose={() => undefined} title="Delete?" />);
    expect(screen.getByRole("dialog")).not.toHaveAttribute("aria-describedby");
  });

  it("shows children and footer actions", () => {
    render(
      <Dialog
        open
        onClose={() => undefined}
        title="T"
        footer={<button type="button">Confirm</button>}
      >
        <p>Are you sure?</p>
      </Dialog>,
    );
    expect(screen.getByText("Are you sure?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();
  });

  describe("dismissing", () => {
    it("the close button reports a dismissal", async () => {
      const onClose = vi.fn();
      render(<Dialog open onClose={onClose} title="T" />);
      const close = screen.getByRole("button", { name: "Close" });
      expect(close.className).toContain("min-h-touch-parent");
      await userEvent.setup().click(close);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("Esc (the browser closes the dialog natively) reports exactly one dismissal", () => {
      const onClose = vi.fn();
      const { container } = render(<Dialog open onClose={onClose} title="T" />);
      nativeDialog(container).close(); // what the browser does on Esc
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("clicking the backdrop dismisses it, clicking the content does not", () => {
      const onClose = vi.fn();
      const { container } = render(
        <Dialog open onClose={onClose} title="T">
          <p>content</p>
        </Dialog>,
      );
      fireEvent.click(screen.getByText("content"));
      expect(onClose).not.toHaveBeenCalled();
      fireEvent.click(nativeDialog(container)); // the backdrop is part of the <dialog> element
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("does NOT report a dismissal when the parent closes it itself", () => {
      const onClose = vi.fn();
      const { container, rerender } = render(<Dialog open onClose={onClose} title="T" />);
      expect(nativeDialog(container)).toHaveAttribute("open");
      rerender(<Dialog open={false} onClose={onClose} title="T" />);
      expect(nativeDialog(container)).not.toHaveAttribute("open");
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  it("starts fresh every time it opens (a form inside does not keep old input)", async () => {
    const user = userEvent.setup();
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          <Dialog open={open} onClose={() => setOpen(false)} title="Add child">
            <label>
              Name
              <input />
            </label>
          </Dialog>
        </>
      );
    }
    render(<Host />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.type(screen.getByLabelText("Name"), "Ada");
    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByLabelText("Name")).toHaveValue("");
  });

  it("puts the first control of the content before the close button in the DOM so it gets initial focus", () => {
    render(
      <Dialog open onClose={() => undefined} title="T">
        <button type="button">First control</button>
      </Dialog>,
    );
    const focusable = screen
      .getAllByRole("button")
      .map((b) => b.textContent?.trim() || b.getAttribute("aria-label"));
    expect(focusable[0]).toBe("First control");
    expect(focusable.at(-1)).toBe("Close");
  });

  describe("page scroll lock", () => {
    it("stops the page scrolling while open and restores it afterwards", () => {
      document.documentElement.style.overflow = "scroll";
      const { rerender, unmount } = render(
        <Dialog open={false} onClose={() => undefined} title="T" />,
      );
      expect(document.documentElement.style.overflow).toBe("scroll");
      rerender(<Dialog open onClose={() => undefined} title="T" />);
      expect(document.documentElement.style.overflow).toBe("hidden");
      rerender(<Dialog open={false} onClose={() => undefined} title="T" />);
      expect(document.documentElement.style.overflow).toBe("scroll");
      unmount();
      document.documentElement.style.overflow = "";
    });

    it("restores scrolling if the dialog is removed while open", () => {
      document.documentElement.style.overflow = "";
      const { unmount } = render(<Dialog open onClose={() => undefined} title="T" />);
      expect(document.documentElement.style.overflow).toBe("hidden");
      unmount();
      expect(document.documentElement.style.overflow).toBe("");
    });
  });
});

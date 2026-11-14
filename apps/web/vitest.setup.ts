import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Unmount rendered components between tests so they cannot leak into each other.
afterEach(() => {
  cleanup();
});

/**
 * TEST-ONLY polyfill: jsdom has <dialog> but not showModal()/close(). This makes dialogs open
 * and close and fire the right events so component logic can be tested. It does NOT simulate the
 * browser's focus trapping or inert background, so those are verified in a real browser.
 */
if (
  typeof HTMLDialogElement !== "undefined" &&
  typeof HTMLDialogElement.prototype.showModal !== "function"
) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
}

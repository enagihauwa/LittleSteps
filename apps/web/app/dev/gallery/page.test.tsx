import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AudioProvider } from "@/components/shared/AudioProvider";
import { CALM_MODE_KEY, resetCalmModeMemory } from "@/lib/motion-preference";
import { mockMatchMedia } from "@/test-utils/match-media";

import { GalleryView } from "./GalleryView";
import GalleryPage, { metadata } from "./page";

describe("component gallery (development only)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    resetCalmModeMemory();
  });

  describe("in development", () => {
    it("shows every child component in the child theme, in the main landmark the skip link targets", () => {
      mockMatchMedia(false);
      const { container } = render(
        <AudioProvider>
          <GalleryView />
        </AudioProvider>,
      );
      const main = screen.getByRole("main");
      expect(main).toHaveAttribute("id", "main-content");
      expect(container.querySelector('[data-theme="child"]')).toBeInTheDocument();

      for (const heading of [
        "BigButton",
        "TileCard",
        "StarMeter",
        "ProgressDots",
        "AudioButton and SoundToggle",
        "Mascot (Pip)",
      ]) {
        expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
      }
    });

    it("is not indexed by search engines", () => {
      expect(metadata.robots).toEqual({ index: false, follow: false });
    });

    it("shows all four mascot expressions", () => {
      mockMatchMedia(false);
      const { container } = render(
        <AudioProvider>
          <GalleryView />
        </AudioProvider>,
      );
      const expressions = [...container.querySelectorAll("svg[data-expression]")].map((svg) =>
        svg.getAttribute("data-expression"),
      );
      for (const expression of ["happy", "cheer", "thinking", "sleepy"]) {
        expect(expressions).toContain(expression);
      }
    });

    it("lets you try the components: buttons count taps and progress moves", async () => {
      mockMatchMedia(false);
      const user = userEvent.setup();
      render(
        <AudioProvider>
          <GalleryView />
        </AudioProvider>,
      );
      expect(screen.getByText("Buttons tapped: 0")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "primary" }));
      expect(screen.getByText("Buttons tapped: 1")).toBeInTheDocument();

      const progress = () => screen.getByRole("progressbar", { name: /Activity \d of 5/ });
      expect(progress()).toHaveAttribute("aria-valuenow", "1");
      await user.click(screen.getByRole("button", { name: "Next activity" }));
      expect(progress()).toHaveAttribute("aria-valuenow", "2");
      expect(screen.getByRole("button", { name: "Previous activity" })).toBeEnabled();
    });

    it("has a calm-mode switch that really changes the stored preference", async () => {
      mockMatchMedia(false);
      const user = userEvent.setup();
      render(
        <AudioProvider>
          <GalleryView />
        </AudioProvider>,
      );
      const toggle = screen.getByRole("checkbox", { name: /Calm mode/ });
      expect(toggle).not.toBeChecked();
      await user.click(toggle);
      expect(toggle).toBeChecked();
      expect(window.localStorage.getItem(CALM_MODE_KEY)).toBe("true");
    });

    it("every interactive child element has an accessible name", () => {
      mockMatchMedia(false);
      const { container } = render(
        <AudioProvider>
          <GalleryView />
        </AudioProvider>,
      );
      const scope = container.querySelector('[data-theme="child"]') as HTMLElement;
      const controls = scope.querySelectorAll("button, a[href]");
      expect(controls.length).toBeGreaterThan(10);
      for (const control of controls) {
        const name = control.getAttribute("aria-label") ?? control.textContent?.trim();
        expect(name, `unnamed control: ${control.outerHTML.slice(0, 80)}`).toBeTruthy();
      }
    });
  });

  describe("page", () => {
    it("in development resolves to the gallery content", async () => {
      mockMatchMedia(false);
      render(<AudioProvider>{await GalleryPage()}</AudioProvider>);
      expect(
        screen.getByRole("heading", { level: 1, name: "Component gallery" }),
      ).toBeInTheDocument();
    });
  });

  describe("in production", () => {
    it("does not exist: the page responds with a not-found error", async () => {
      vi.stubEnv("NODE_ENV", "production");
      await expect(GalleryPage()).rejects.toThrow();
    });
  });
});

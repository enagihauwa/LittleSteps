import { QueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AudioProvider } from "@/components/shared/AudioProvider";
import { QueryProvider } from "@/components/shared/QueryProvider";
import { AudioService } from "@/lib/audio/audio-service";
import { AUDIO_MANIFEST } from "@/lib/audio/manifest";
import { describeViolations, expectNoA11yViolations, runAxe } from "@/test-utils/axe";
import { mockMatchMedia } from "@/test-utils/match-media";

import { GalleryView } from "./GalleryView";

/**
 * The gallery shows every component and variant (coverage.test.ts), so running axe on it checks
 * them all together, in the states a person can reach by tapping: closed, dialog open, and form
 * errors showing.
 */
function renderGallery() {
  mockMatchMedia(false);
  const audio = new AudioService({ manifest: AUDIO_MANIFEST, storage: null });
  return render(
    <QueryProvider client={new QueryClient()}>
      <AudioProvider service={audio}>
        <GalleryView />
      </AudioProvider>
    </QueryProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("component gallery: automated accessibility checks (axe)", () => {
  it("has no violations as first shown", async () => {
    const { container } = renderGallery();
    await expectNoA11yViolations(container, { page: true });
  });

  it("has no violations with the delete dialog open", async () => {
    const user = userEvent.setup();
    renderGallery();
    await user.click(screen.getByRole("button", { name: "Delete profile…" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await expectNoA11yViolations(document.body, { page: true });
  });

  it("has no violations with form errors showing", async () => {
    const user = userEvent.setup();
    renderGallery();
    await user.click(screen.getByRole("button", { name: "Add child" }));
    const nickname = screen.getByRole("textbox", { name: /Nickname/ });
    expect(nickname).toHaveAttribute("aria-invalid", "true");
    await expectNoA11yViolations(document.body, { page: true });
  });

  it("has no violations with sound switched off", async () => {
    const user = userEvent.setup();
    renderGallery();
    await user.click(screen.getByRole("switch", { name: "Sound" }));
    await expectNoA11yViolations(document.body, { page: true });
  });

  it("has no violations in calm mode", async () => {
    const user = userEvent.setup();
    renderGallery();
    await user.click(screen.getByRole("checkbox", { name: /Calm mode/ }));
    await expectNoA11yViolations(document.body, { page: true });
  });
});

describe("the axe helper really finds problems (so a clean result means something)", () => {
  it("flags a button with no name", async () => {
    const { container } = render(<button type="button" />);
    const results = await runAxe(container);
    expect(results.violations.map((v) => v.id)).toContain("button-name");
    expect(describeViolations(results)).toContain("button-name");
  });

  it("flags an image with no alternative text", async () => {
    // Deliberately wrong markup, to prove the helper notices it.
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    const { container } = render(<img src="/x.png" />);
    expect((await runAxe(container)).violations.map((v) => v.id)).toContain("image-alt");
  });

  it("flags an input with no label", async () => {
    const { container } = render(<input type="text" />);
    expect((await runAxe(container)).violations.map((v) => v.id)).toContain("label");
  });

  it("flags invalid ARIA", async () => {
    const { container } = render(<div role="banana">x</div>);
    expect((await runAxe(container)).violations.length).toBeGreaterThan(0);
  });

  it("flags a list that contains something other than list items", async () => {
    const { container } = render(
      <ul>
        <div>not an item</div>
      </ul>,
    );
    expect((await runAxe(container)).violations.map((v) => v.id)).toContain("list");
  });

  it("expectNoA11yViolations fails with the readable list", async () => {
    const { container } = render(<button type="button" />);
    await expect(expectNoA11yViolations(container)).rejects.toThrow(/button-name/);
  });
});

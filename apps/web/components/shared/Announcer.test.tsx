import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAnnounce } from "@/hooks/useAnnounce";

import { AnnouncerProvider } from "./Announcer";

function Trigger({
  message,
  politeness,
}: {
  message: string;
  politeness?: "polite" | "assertive";
}) {
  const announce = useAnnounce();
  return (
    <button type="button" onClick={() => announce(message, politeness)}>
      go
    </button>
  );
}

const polite = () => screen.getByRole("status");
const assertive = () => screen.getByRole("alert");
const click = () => fireEvent.click(screen.getByRole("button", { name: "go" }));
const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe("announcer (screen-reader live regions)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders a polite status region and an assertive alert region, both empty at first", () => {
    render(
      <AnnouncerProvider>
        <p>page</p>
      </AnnouncerProvider>,
    );
    expect(polite()).toHaveAttribute("aria-live", "polite");
    expect(polite()).toHaveAttribute("aria-atomic", "true");
    expect(assertive()).toHaveAttribute("aria-live", "assertive");
    expect(assertive()).toHaveAttribute("aria-atomic", "true");
    expect(polite()).toBeEmptyDOMElement();
    expect(assertive()).toBeEmptyDOMElement();
  });

  it("keeps the regions out of sight but in the accessibility tree (never display:none or hidden)", () => {
    render(<AnnouncerProvider>x</AnnouncerProvider>);
    for (const region of [polite(), assertive()]) {
      expect(region.className).toContain("sr-only");
      expect(region.className).not.toMatch(/\b(hidden|invisible)\b/);
      expect(region).not.toHaveAttribute("hidden");
      expect(region).not.toHaveAttribute("aria-hidden");
    }
  });

  it("announces a polite message in the status region", () => {
    render(
      <AnnouncerProvider>
        <Trigger message="Child profile saved" />
      </AnnouncerProvider>,
    );
    click();
    advance(60);
    expect(polite()).toHaveTextContent("Child profile saved");
    expect(assertive()).toBeEmptyDOMElement();
  });

  it("announces urgent messages in the assertive region only", () => {
    render(
      <AnnouncerProvider>
        <Trigger message="Could not save" politeness="assertive" />
      </AnnouncerProvider>,
    );
    click();
    advance(60);
    expect(assertive()).toHaveTextContent("Could not save");
    expect(polite()).toBeEmptyDOMElement();
  });

  it("announces the same message again (the region is cleared first so screen readers re-read it)", () => {
    render(
      <AnnouncerProvider>
        <Trigger message="Saved" />
      </AnnouncerProvider>,
    );
    click();
    advance(60);
    expect(polite()).toHaveTextContent("Saved");

    click(); // same text again
    expect(polite()).toBeEmptyDOMElement(); // cleared immediately, so the next set is a change
    advance(60);
    expect(polite()).toHaveTextContent("Saved");
  });

  it("replaces an older message with a newer one rather than queueing stale text", () => {
    function Two() {
      const announce = useAnnounce();
      return (
        <>
          <button type="button" onClick={() => announce("first")}>
            a
          </button>
          <button type="button" onClick={() => announce("second")}>
            b
          </button>
        </>
      );
    }
    render(
      <AnnouncerProvider>
        <Two />
      </AnnouncerProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "a" }));
    fireEvent.click(screen.getByRole("button", { name: "b" }));
    advance(60);
    expect(polite()).toHaveTextContent("second");
    expect(polite()).not.toHaveTextContent("first");
  });

  it("removes the message after a while so it cannot be read out of context", () => {
    render(
      <AnnouncerProvider>
        <Trigger message="Saved" />
      </AnnouncerProvider>,
    );
    click();
    advance(60);
    expect(polite()).toHaveTextContent("Saved");
    advance(6000);
    expect(polite()).toBeEmptyDOMElement();
  });

  it("clears pending timers when unmounted", () => {
    const { unmount } = render(
      <AnnouncerProvider>
        <Trigger message="Saved" />
      </AnnouncerProvider>,
    );
    click();
    unmount();
    expect(() => advance(10_000)).not.toThrow();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("fails loudly if used without the provider (an accessibility feature must not silently vanish)", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => renderHook(() => useAnnounce())).toThrow(/AnnouncerProvider/);
  });
});

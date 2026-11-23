import { afterEach, describe, expect, it, vi } from "vitest";

import { fileSafe, saveJson, today } from "./save-file";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("file names", () => {
  it("today is a date without a time", () => {
    expect(today(new Date("2026-11-23T23:59:59.000Z"))).toBe("2026-11-23");
  });

  it("keeps names safe: letters and digits only, words joined by dashes", () => {
    expect(fileSafe("Mia")).toBe("mia");
    expect(fileSafe("Anna Maria")).toBe("anna-maria");
    expect(fileSafe("  ../Leo?! ")).toBe("leo");
    expect(fileSafe("Zoë")).toBe("zoe");
    expect(fileSafe("***")).toBe("child");
  });
});

describe("saveJson", () => {
  it("makes a local file from the data, clicks a download link to it, and releases it later", async () => {
    vi.useFakeTimers();
    const create = vi.fn(() => "blob:fake");
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    let clicked: HTMLAnchorElement | null = null;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
      clicked = document.querySelector<HTMLAnchorElement>("a[download]");
    });

    saveJson({ a: 1 }, "data.json");

    expect(create).toHaveBeenCalledTimes(1);
    const blob = (create.mock.calls[0] as unknown as [Blob])[0];
    expect(blob.type).toBe("application/json");
    expect(await blob.text()).toBe(JSON.stringify({ a: 1 }, null, 2));
    expect((clicked as HTMLAnchorElement | null)?.getAttribute("download")).toBe("data.json");
    expect((clicked as HTMLAnchorElement | null)?.getAttribute("href")).toBe("blob:fake");
    expect(document.querySelector("a[download]")).toBeNull(); // the link is removed again
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(10_000);
    expect(revoke).toHaveBeenCalledWith("blob:fake");
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { forgetAnimationData, loadAnimationData } from "./data";

beforeEach(() => forgetAnimationData());
afterEach(() => vi.unstubAllGlobals());

const reply = (ok: boolean, body: unknown = { layers: [] }) =>
  vi.fn(() => Promise.resolve({ ok, json: () => Promise.resolve(body) }));

describe("loadAnimationData", () => {
  it("fetches a file once and remembers it", async () => {
    vi.stubGlobal("fetch", reply(true));
    await loadAnimationData("/animations/a.json");
    await loadAnimationData("/animations/a.json");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("gives every caller its own copy, because the player may change what it is given", async () => {
    vi.stubGlobal("fetch", reply(true, { layers: [1] }));
    const first = (await loadAnimationData("/a")) as { layers: number[] };
    first.layers.push(2);
    const second = (await loadAnimationData("/a")) as { layers: number[] };
    expect(second.layers).toEqual([1]);
  });

  it("does not remember a failure: the next ask tries again", async () => {
    vi.stubGlobal("fetch", reply(false));
    await expect(loadAnimationData("/missing")).rejects.toThrow("animation file missing");
    vi.stubGlobal("fetch", reply(true));
    await expect(loadAnimationData("/missing")).resolves.toEqual({ layers: [] });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("keeps different files apart", async () => {
    vi.stubGlobal("fetch", reply(true));
    await loadAnimationData("/one");
    await loadAnimationData("/two");
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

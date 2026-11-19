import { describe, expect, it, vi } from "vitest";

import { detectWebGL, isLowPower, maxFps, pixelRatioCap } from "./capabilities";

function documentWith(getContext: (kind: string) => unknown) {
  return { createElement: () => ({ getContext }) } as unknown as Document;
}

describe("detectWebGL", () => {
  it("is true when a context can be made, and releases the test context at once", () => {
    const loseContext = vi.fn();
    const getExtension = vi.fn(() => ({ loseContext }));
    expect(detectWebGL(documentWith(() => ({ getExtension })))).toBe(true);
    expect(loseContext).toHaveBeenCalled();
  });

  it("falls back from webgl2 to webgl", () => {
    const asked: string[] = [];
    const gl = { getExtension: () => null };
    const found = detectWebGL(
      documentWith((kind) => {
        asked.push(kind);
        return kind === "webgl" ? gl : null;
      }),
    );
    expect(found).toBe(true);
    expect(asked).toEqual(["webgl2", "webgl"]);
  });

  it("is false when there is no context, and when the browser throws", () => {
    expect(detectWebGL(documentWith(() => null))).toBe(false);
    expect(
      detectWebGL(
        documentWith(() => {
          throw new Error("blocked");
        }),
      ),
    ).toBe(false);
  });

  it("never asks for the renderer or vendor name (nothing that identifies the device)", () => {
    const getExtension = vi.fn((_name: string) => null);
    detectWebGL(documentWith(() => ({ getExtension, getParameter: vi.fn() })));
    expect(getExtension.mock.calls.map(([name]) => name)).toEqual(["WEBGL_lose_context"]);
  });
});

describe("isLowPower", () => {
  it.each([
    [{ hardwareConcurrency: 2 }, true],
    [{ hardwareConcurrency: 4 }, true],
    [{ hardwareConcurrency: 8 }, false],
    [{ hardwareConcurrency: 8, deviceMemory: 2 }, true],
    [{ hardwareConcurrency: 8, deviceMemory: 4 }, false],
    [{ deviceMemory: 1 }, true],
    [{}, false], // unknown means capable, so a missing API never makes a good device look poor
  ])("%j is low power: %s", (info, expected) => expect(isLowPower(info)).toBe(expected));
});

describe("render limits", () => {
  it("caps the pixel ratio lower on weak devices, and never below 1", () => {
    expect(pixelRatioCap(3, false)).toBe(2);
    expect(pixelRatioCap(3, true)).toBe(1);
    expect(pixelRatioCap(1.5, false)).toBe(1.5);
    expect(pixelRatioCap(0, false)).toBe(1);
  });

  it("draws fewer frames per second on weak devices", () => {
    expect(maxFps(true)).toBe(30);
    expect(maxFps(false)).toBe(60);
  });
});

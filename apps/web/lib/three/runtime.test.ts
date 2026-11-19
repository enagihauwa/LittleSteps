import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cameraPosition = { set: vi.fn() };
const renderer = {
  setPixelRatio: vi.fn(),
  setSize: vi.fn(),
  render: vi.fn(),
  dispose: vi.fn(),
  forceContextLoss: vi.fn(),
};

vi.mock("three", () => {
  class Object3D {
    children: Object3D[] = [];
    rotation = { x: 0, y: 0 };
    geometry?: { dispose: () => void };
    material?: { dispose: () => void } | { dispose: () => void }[];
    add(child: Object3D) {
      this.children.push(child);
    }
    clear() {
      this.children = [];
    }
    traverse(visit: (o: Object3D) => void) {
      visit(this);
      this.children.forEach((c) => c.traverse(visit));
    }
  }
  return {
    Group: class extends Object3D {},
    Scene: class extends Object3D {},
    PerspectiveCamera: class {
      position = cameraPosition;
    },
    WebGLRenderer: class {
      constructor() {
        return renderer;
      }
    },
  };
});

import { Group } from "three";

import { createRuntime, type RuntimeOptions } from "./runtime";

// A controllable animation clock.
let queue = new Map<number, FrameRequestCallback>();
let nextId = 1;
function stepFrame(at: number) {
  const pending = [...queue.entries()];
  queue = new Map();
  for (const [, callback] of pending) callback(at);
}

const geometry = { dispose: vi.fn() };
const material = { dispose: vi.fn() };
const secondMaterial = { dispose: vi.fn() };

function setup(overrides: Partial<RuntimeOptions> = {}) {
  const canvas = document.createElement("canvas");
  const update = vi.fn();
  const root = new Group();
  const mesh = new Group() as Group & {
    geometry?: typeof geometry;
    material?: (typeof material)[];
  };
  mesh.geometry = geometry;
  mesh.material = [material, secondMaterial];
  root.add(mesh);
  const onContextLost = vi.fn();
  const runtime = createRuntime({
    canvas,
    build: () => ({ root, update }),
    size: 200,
    pixelRatio: 2,
    maxFps: 30,
    onContextLost,
    ...overrides,
  });
  return { runtime, canvas, update, onContextLost, root };
}

beforeEach(() => {
  queue = new Map();
  nextId = 1;
  vi.spyOn(performance, "now").mockReturnValue(0);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    const id = nextId++;
    queue.set(id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => queue.delete(id));
  for (const fn of [
    ...Object.values(renderer),
    geometry.dispose,
    material.dispose,
    secondMaterial.dispose,
  ]) {
    fn.mockClear();
  }
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("createRuntime", () => {
  it("sizes the renderer from the options and draws nothing until asked", () => {
    setup();
    expect(renderer.setPixelRatio).toHaveBeenCalledWith(2);
    expect(renderer.setSize).toHaveBeenCalledWith(200, 200, false);
    expect(renderer.render).not.toHaveBeenCalled();
    expect(queue.size).toBe(0);
  });

  it("stands the camera back as far as the scene asks (wide scenes must fit), 7 by default", () => {
    setup();
    expect(cameraPosition.set).toHaveBeenLastCalledWith(0, 0, 7);
    setup({ build: () => ({ root: new Group(), distance: 11 }) });
    expect(cameraPosition.set).toHaveBeenLastCalledWith(0, 0, 11);
  });

  it("draws continuously while animating, at no more than the frame cap", () => {
    const { runtime, update } = setup({ maxFps: 30 });
    runtime.setAnimating(true);
    stepFrame(0); // first frame
    stepFrame(16); // 16 ms later: over the 30 fps cap, skipped
    stepFrame(33); // 33 ms since the last drawn frame: drawn
    expect(renderer.render).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenCalledTimes(2);
    expect(queue.size).toBe(1); // still looping
  });

  it("a higher cap draws more often", () => {
    const { runtime } = setup({ maxFps: 60 });
    runtime.setAnimating(true);
    for (const at of [0, 17, 34, 51]) stepFrame(at);
    expect(renderer.render).toHaveBeenCalledTimes(4);
  });

  it("stops the loop when paused, and starts it again when resumed", () => {
    const { runtime } = setup();
    runtime.setAnimating(true);
    stepFrame(0);
    runtime.setRunning(false);
    expect(queue.size).toBe(0);
    const drawn = renderer.render.mock.calls.length;
    stepFrame(100);
    expect(renderer.render).toHaveBeenCalledTimes(drawn);
    runtime.setRunning(true);
    expect(queue.size).toBe(1);
  });

  it("not animating: draws once, then only when the scene is turned (no loop in the background)", () => {
    const { runtime } = setup();
    runtime.setAnimating(true);
    stepFrame(0);
    runtime.setAnimating(false);
    expect(queue.size).toBe(0);
    const drawn = renderer.render.mock.calls.length;
    runtime.rotate(0.3, 0);
    expect(renderer.render).toHaveBeenCalledTimes(drawn + 1);
    expect(queue.size).toBe(0);
  });

  it("turning moves the pivot, and looking up or down is limited", () => {
    const { runtime } = setup();
    runtime.setAnimating(false);
    runtime.rotate(0.5, 5);
    runtime.rotate(0.5, 5);
    const drawnScene = renderer.render.mock.calls.at(-1)![0] as {
      children: { rotation: { x: number; y: number } }[];
    };
    const pivot = drawnScene.children[0]!;
    expect(pivot.rotation.y).toBeCloseTo(1);
    expect(pivot.rotation.x).toBeCloseTo(1.1); // clamped, not 10
    runtime.rotate(0, -50);
    expect(pivot.rotation.x).toBeCloseTo(-1.1);
  });

  it("frees geometry, every material, the renderer and the GPU context, once", () => {
    const { runtime } = setup();
    runtime.setAnimating(true);
    runtime.dispose();
    runtime.dispose();
    expect(geometry.dispose).toHaveBeenCalledTimes(1);
    expect(material.dispose).toHaveBeenCalledTimes(1);
    expect(secondMaterial.dispose).toHaveBeenCalledTimes(1);
    expect(renderer.dispose).toHaveBeenCalledTimes(1);
    expect(renderer.forceContextLoss).toHaveBeenCalledTimes(1);
    expect(queue.size).toBe(0);
  });

  it("draws nothing after it is disposed", () => {
    const { runtime } = setup();
    runtime.setAnimating(true);
    runtime.dispose();
    const drawn = renderer.render.mock.calls.length;
    runtime.rotate(1, 1);
    runtime.renderOnce();
    runtime.setAnimating(true);
    stepFrame(500);
    expect(renderer.render).toHaveBeenCalledTimes(drawn);
  });

  it("reports a lost graphics context, and stops listening once disposed", () => {
    const { runtime, canvas, onContextLost } = setup();
    const lost = new Event("webglcontextlost", { cancelable: true });
    canvas.dispatchEvent(lost);
    expect(onContextLost).toHaveBeenCalledTimes(1);
    expect(lost.defaultPrevented).toBe(true);
    runtime.dispose();
    canvas.dispatchEvent(new Event("webglcontextlost"));
    expect(onContextLost).toHaveBeenCalledTimes(1);
  });
});

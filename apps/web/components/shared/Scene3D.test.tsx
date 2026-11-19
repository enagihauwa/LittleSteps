import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MotionLevel } from "@/lib/motion-level";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { Scene3D } from "./Scene3D";

const runtime = {
  setAnimating: vi.fn(),
  setRunning: vi.fn(),
  rotate: vi.fn(),
  renderOnce: vi.fn(),
  dispose: vi.fn(),
};
const createRuntime = vi.fn((options: unknown) => {
  void options;
  return runtime;
});
vi.mock("@/lib/three/runtime", () => ({
  createRuntime: (options: unknown) => createRuntime(options),
}));

const star = vi.fn((_context: unknown) => ({ root: {} }));
vi.mock("@/lib/three/scenes", () => ({ SCENE_BUILDERS: { star: (c: unknown) => star(c) } }));

let webgl = true;
let lowPower = false;
vi.mock("@/lib/three/capabilities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/three/capabilities")>()),
  detectWebGL: () => webgl,
  isLowPower: () => lowPower,
}));

let level: MotionLevel = "full";
vi.mock("@/hooks/useMotionPreference", () => ({ useMotionPreference: () => ({ level }) }));

let observerCallback: (records: { isIntersecting: boolean }[]) => void = () => undefined;

beforeEach(() => {
  level = "full";
  webgl = true;
  lowPower = false;
  for (const fn of [...Object.values(runtime), createRuntime, star]) fn.mockClear();
  createRuntime.mockImplementation(() => runtime);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: typeof observerCallback) {
        observerCallback = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
  Object.defineProperty(document, "hidden", { configurable: true, value: false });
  Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 3 });
});
afterEach(() => vi.unstubAllGlobals());

const group = () => screen.getByRole("group", { name: "A spinning star" });
const ready = () => waitFor(() => expect(createRuntime).toHaveBeenCalled());
const options = () =>
  createRuntime.mock.calls[0]![0] as {
    size: number;
    pixelRatio: number;
    maxFps: number;
    build: () => unknown;
    onContextLost: () => void;
  };

describe("Scene3D", () => {
  it("loads, then draws continuously at the full motion level", async () => {
    render(<Scene3D sceneKey="star" label="A spinning star" size={200} />);
    await ready();
    await waitFor(() => expect(runtime.setAnimating).toHaveBeenCalledWith(true));
    expect(runtime.setRunning).toHaveBeenCalledWith(true);
    expect(options()).toMatchObject({ size: 200, pixelRatio: 2, maxFps: 60 });
  });

  it.each<MotionLevel>(["calm", "off"])(
    "%s: a still scene that does not move by itself",
    async (value) => {
      level = value;
      render(<Scene3D sceneKey="star" label="A spinning star" />);
      await ready();
      await waitFor(() => expect(runtime.setAnimating).toHaveBeenCalledWith(false));
      expect(runtime.setAnimating).not.toHaveBeenCalledWith(true);
    },
  );

  it("a weak device gets a lower pixel ratio, a lower frame rate and simple materials", async () => {
    lowPower = true;
    render(<Scene3D sceneKey="star" label="A spinning star" />);
    await ready();
    expect(options()).toMatchObject({ pixelRatio: 1, maxFps: 30 });
    options().build();
    expect(star).toHaveBeenCalledWith({ lowPower: true });
  });

  it("without WebGL: shows the 2D picture and never loads the 3D code", async () => {
    webgl = false;
    render(<Scene3D sceneKey="star" label="A spinning star" />);
    expect(await screen.findByText("⭐")).toBeInTheDocument();
    await act(async () => undefined);
    expect(createRuntime).not.toHaveBeenCalled();
    expect(group()).not.toHaveAttribute("tabindex"); // nothing to turn, so not a stop in the tab order
    expect(group()).toHaveAccessibleDescription("A golden collectible star that turns slowly.");
  });

  it("if the 3D cannot start, the 2D picture stays and the page still works", async () => {
    createRuntime.mockImplementationOnce(() => {
      throw new Error("shader failed");
    });
    render(<Scene3D sceneKey="star" label="A spinning star" />);
    await act(async () => undefined);
    await waitFor(() => expect(screen.getByText("⭐")).toBeInTheDocument());
    expect(runtime.setAnimating).not.toHaveBeenCalled();
  });

  it("if the graphics context is lost, it frees everything and shows the 2D picture", async () => {
    render(<Scene3D sceneKey="star" label="A spinning star" />);
    await ready();
    await waitFor(() => expect(screen.queryByText("⭐")).toBeNull());
    act(() => options().onContextLost());
    expect(runtime.dispose).toHaveBeenCalled();
    expect(await screen.findByText("⭐")).toBeInTheDocument();
  });

  it("has a name and a description, and can be reached and turned with the keyboard", async () => {
    render(<Scene3D sceneKey="star" label="A spinning star" />);
    await ready();
    await waitFor(() => expect(group()).toHaveAttribute("tabindex", "0"));
    expect(group()).toHaveAttribute("aria-roledescription", "3D view");
    expect(group()).toHaveAccessibleDescription(/Turn it with the arrow keys/);
    fireEvent.keyDown(group(), { key: "ArrowRight" });
    fireEvent.keyDown(group(), { key: "ArrowLeft" });
    fireEvent.keyDown(group(), { key: "ArrowUp" });
    fireEvent.keyDown(group(), { key: "ArrowDown" });
    expect(runtime.rotate.mock.calls).toEqual([
      [0.3, 0],
      [-0.3, 0],
      [0, -0.3],
      [0, 0.3],
    ]);
    fireEvent.keyDown(group(), { key: "a" });
    expect(runtime.rotate).toHaveBeenCalledTimes(4);
  });

  it("keyboard turning works in calm mode too (the person is moving it, not the screen)", async () => {
    level = "calm";
    render(<Scene3D sceneKey="star" label="A spinning star" />);
    await ready();
    fireEvent.keyDown(group(), { key: "ArrowRight" });
    expect(runtime.rotate).toHaveBeenCalledWith(0.3, 0);
  });

  it("turns by dragging, by the distance dragged", async () => {
    const { container } = render(<Scene3D sceneKey="star" label="A spinning star" />);
    await ready();
    const canvas = container.querySelector("canvas")!;
    fireEvent.pointerMove(canvas, { clientX: 50, clientY: 50 }); // not pressed yet: nothing
    expect(runtime.rotate).not.toHaveBeenCalled();
    fireEvent.pointerDown(canvas, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 60, clientY: 30, pointerId: 1 });
    expect(runtime.rotate).toHaveBeenCalledWith(0.5, 0.2);
    fireEvent.pointerUp(canvas, { pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 90, clientY: 90 });
    expect(runtime.rotate).toHaveBeenCalledTimes(1);
  });

  it("pauses when scrolled away or the tab is hidden, and plays again after", async () => {
    render(<Scene3D sceneKey="star" label="A spinning star" />);
    await ready();
    await waitFor(() => expect(runtime.setRunning).toHaveBeenCalledWith(true));
    act(() => observerCallback([{ isIntersecting: false }]));
    await waitFor(() => expect(runtime.setRunning).toHaveBeenLastCalledWith(false));
    act(() => observerCallback([{ isIntersecting: true }]));
    await waitFor(() => expect(runtime.setRunning).toHaveBeenLastCalledWith(true));
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    await waitFor(() => expect(runtime.setRunning).toHaveBeenLastCalledWith(false));
  });

  it("frees everything when it goes away", async () => {
    const { unmount } = render(<Scene3D sceneKey="star" label="A spinning star" />);
    await ready();
    unmount();
    expect(runtime.dispose).toHaveBeenCalled();
  });

  it("has no accessibility violations (loading, ready and fallback)", async () => {
    const { container, unmount } = render(<Scene3D sceneKey="star" label="A spinning star" />);
    await expectNoA11yViolations(container);
    await ready();
    await waitFor(() => expect(group()).toHaveAttribute("tabindex", "0"));
    await expectNoA11yViolations(container);
    unmount();
    webgl = false;
    const second = render(<Scene3D sceneKey="shapes" label="Turnable shapes" />);
    await screen.findByText("🔷");
    await expectNoA11yViolations(second.container);
  });
});

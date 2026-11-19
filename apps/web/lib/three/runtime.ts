import {
  Group,
  type Material,
  type Mesh,
  type Object3D,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";

/** What a scene builder returns: the things to draw, and how they move by themselves. */
export interface SceneBuild {
  root: Object3D;
  /** Called every drawn frame at the full motion level, with seconds since the scene began. */
  update?: (seconds: number) => void;
  /** How far the camera stands back so the whole scene fits the square (default 7). */
  distance?: number;
}

export interface RuntimeOptions {
  canvas: HTMLCanvasElement;
  build: () => SceneBuild;
  size: number;
  pixelRatio: number;
  maxFps: number;
  /** Called if the graphics context is lost (the system took the GPU back). */
  onContextLost: () => void;
}

export interface Runtime {
  /** Draw continuously with the scene's own motion (full level) or only when something changes. */
  setAnimating(animating: boolean): void;
  /** Pause (off-screen, hidden tab) and resume. */
  setRunning(running: boolean): void;
  /** Turn the scene by the person's hand, in radians. */
  rotate(yaw: number, pitch: number): void;
  /** Draw once now. */
  renderOnce(): void;
  /** Free everything: loop, listeners, geometry, materials, renderer and the GPU context. */
  dispose(): void;
}

const MAX_PITCH = 1.1;
const DEFAULT_DISTANCE = 7;

function disposeObject(root: Object3D): void {
  root.traverse((object) => {
    const mesh = object as Partial<Mesh>;
    mesh.geometry?.dispose();
    const material = mesh.material as Material | Material[] | undefined;
    for (const m of Array.isArray(material) ? material : material ? [material] : []) m.dispose();
  });
}

/**
 * Owns one WebGL renderer and one scene. It draws only when asked to: nothing runs in the
 * background, the frame rate is capped, and `dispose` returns every GPU resource.
 */
export function createRuntime(options: RuntimeOptions): Runtime {
  const { canvas, size, maxFps } = options;
  const renderer = new WebGLRenderer({ canvas, antialias: options.pixelRatio < 2, alpha: true });
  renderer.setPixelRatio(options.pixelRatio);
  renderer.setSize(size, size, false);

  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 50);

  const built = options.build();
  camera.position.set(0, 0, built.distance ?? DEFAULT_DISTANCE);
  // The person's turning goes on an outer pivot, so the scene's own motion never fights it.
  const pivot = new Group();
  pivot.add(built.root);
  scene.add(pivot);

  const onLost = (event: Event) => {
    event.preventDefault();
    options.onContextLost();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  let animating = false;
  let running = true;
  let disposed = false;
  let frame = 0;
  let lastDrawn = -Infinity; // so the very first frame is always drawn
  const started = performance.now();

  const draw = () => renderer.render(scene, camera);

  const tick = (now: number) => {
    frame = 0;
    if (disposed || !running || !animating) return;
    frame = requestAnimationFrame(tick);
    if (now - lastDrawn < 1000 / maxFps - 1) return; // over the cap: skip this frame
    lastDrawn = now;
    built.update?.((now - started) / 1000);
    draw();
  };

  const schedule = () => {
    if (!disposed && running && animating && frame === 0) frame = requestAnimationFrame(tick);
  };

  return {
    setAnimating(value) {
      animating = value;
      if (value) schedule();
      else {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        if (!disposed) draw();
      }
    },
    setRunning(value) {
      running = value;
      if (value) schedule();
      else if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    },
    rotate(yaw, pitch) {
      pivot.rotation.y += yaw;
      pivot.rotation.x = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pivot.rotation.x + pitch));
      if (!animating && !disposed) draw();
    },
    renderOnce() {
      if (!disposed) draw();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      canvas.removeEventListener("webglcontextlost", onLost);
      disposeObject(scene);
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

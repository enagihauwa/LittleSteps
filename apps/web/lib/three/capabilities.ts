/**
 * What this device can do for 3D, worked out WITHOUT loading Three.js and without reading
 * anything that identifies the device: no renderer or vendor strings are read, and nothing is
 * ever read back from the canvas (no fingerprinting, ADR-043).
 */

/** True when the browser can make a WebGL context. The test context is released straight away. */
export function detectWebGL(doc: Pick<Document, "createElement"> = document): boolean {
  try {
    const canvas = doc.createElement("canvas");
    const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as
      WebGLRenderingContext | WebGL2RenderingContext | null;
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

interface DeviceInfo {
  hardwareConcurrency?: number;
  /** Chromium only; undefined elsewhere. */
  deviceMemory?: number;
}

/**
 * Few CPU cores (4 or fewer) or little memory (2 GB or less) means a low-power device: simpler
 * materials, fewer polygons, a lower frame rate and pixel ratio. Unknown values count as capable
 * so that a missing API never makes a good device look poor.
 */
export function isLowPower(info: DeviceInfo = navigator as unknown as DeviceInfo): boolean {
  const cores = info.hardwareConcurrency;
  const memory = info.deviceMemory;
  return (cores !== undefined && cores <= 4) || (memory !== undefined && memory <= 2);
}

/** Highest device pixel ratio to render at: sharper than 2 costs a lot and shows little. */
export function pixelRatioCap(devicePixelRatio: number, lowPower: boolean): number {
  const cap = lowPower ? 1 : 2;
  return Math.max(1, Math.min(devicePixelRatio || 1, cap));
}

/** Most frames per second to draw. */
export function maxFps(lowPower: boolean): number {
  return lowPower ? 30 : 60;
}

// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Three.js is heavy, so it must only ever be loaded by a screen that shows a scene. Only the
 * files in lib/three that need it may import "three"; those files may only be imported with
 * import() (never a static import), and only from Scene3D.
 */
const WEB = fileURLToPath(new URL("../../", import.meta.url));
const SKIP = new Set(["node_modules", ".next", "coverage", ".turbo"]);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return SKIP.has(name) ? [] : sources(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const files = sources(WEB).map((path) => ({
  path: relative(WEB, path).split(sep).join("/"),
  text: readFileSync(path, "utf8"),
}));
const staticImport = (module: string) =>
  new RegExp(`^import\\s+(?!type\\b)[^;]*from\\s+["'][^"']*${module}["']`, "m");

describe("the 3D code stays lazy", () => {
  it("only lib/three/runtime.ts and lib/three/scenes.ts import three", () => {
    const importers = files.filter((f) => /from\s+["']three["']/.test(f.text)).map((f) => f.path);
    expect(importers.sort()).toEqual(["lib/three/runtime.ts", "lib/three/scenes.ts"]);
  });

  it("nothing imports the runtime or the scenes statically (types excepted)", () => {
    for (const f of files) {
      if (f.path.startsWith("lib/three/")) continue;
      expect(f.text, f.path).not.toMatch(staticImport("lib/three/runtime"));
      expect(f.text, f.path).not.toMatch(staticImport("lib/three/scenes"));
    }
  });

  it("Scene3D loads them with import() inside an effect", () => {
    const scene = files.find((f) => f.path === "components/shared/Scene3D.tsx")!.text;
    expect(scene).toMatch(/import\(\s*"@\/lib\/three\/runtime"\s*\)/);
    expect(scene).toMatch(/import\(\s*"@\/lib\/three\/scenes"\s*\)/);
  });

  it("nothing in lib/three reads back from the canvas or asks what graphics card this is", () => {
    for (const f of files.filter((x) => x.path.startsWith("lib/three/"))) {
      expect(f.text, f.path).not.toMatch(
        /WEBGL_debug_renderer_info|UNMASKED_|toDataURL|getImageData|readPixels|toBlob/,
      );
    }
  });
});

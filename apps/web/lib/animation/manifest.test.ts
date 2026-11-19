// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { ANIMATION_MANIFEST, MAX_ANIMATION_BYTES } from "./manifest";

const WEB = fileURLToPath(new URL("../../", import.meta.url));
const FILES = join(WEB, "public", "animations");
const licences = readFileSync(join(WEB, "..", "..", "docs", "ASSET_LICENSES.md"), "utf8");
const entries = Object.entries(ANIMATION_MANIFEST);

describe("animation manifest", () => {
  it.each(entries)(
    "%s: the file exists, is valid Lottie JSON and is under the size limit",
    (key, entry) => {
      const path = join(FILES, `${key}.json`);
      expect(entry.src).toBe(`/animations/${key}.json`);
      expect(existsSync(path), path).toBe(true);
      expect(statSync(path).size).toBeLessThanOrEqual(MAX_ANIMATION_BYTES);
      const data = JSON.parse(readFileSync(path, "utf8")) as {
        v: string;
        fr: number;
        op: number;
        layers: unknown[];
        assets: unknown[];
      };
      expect(data.v).toBeTruthy();
      expect(data.layers.length).toBeGreaterThan(0);
      expect(data.assets, "no embedded or external images").toEqual([]);
      expect(entry.posterFrame).toBeGreaterThanOrEqual(0);
      expect(entry.posterFrame).toBeLessThan(data.op);
    },
  );

  it.each(entries)("%s: contains no web address or script", (key) => {
    const text = readFileSync(join(FILES, `${key}.json`), "utf8");
    expect(text).not.toMatch(/https?:|data:|javascript:|\bx\s*:\s*"/i);
  });

  it.each(entries)("%s: has a licence row in docs/ASSET_LICENSES.md", (key) => {
    expect(licences).toContain(`${key}.json`);
  });

  it("every file in public/animations is in the manifest (nothing unlisted ships)", () => {
    const files = readdirSync(FILES)
      .map((name) => name.replace(/\.json$/, ""))
      .sort();
    expect(files).toEqual(Object.keys(ANIMATION_MANIFEST).sort());
  });
});

describe("the player stays out of the initial bundle", () => {
  const source = readFileSync(join(WEB, "components", "shared", "LottieAnimation.tsx"), "utf8");

  it("is imported only with import(), never with a static import", () => {
    expect(source).not.toMatch(/^import\s+(?!type\b)[^;]*from\s+["']lottie-web/m);
    expect(source).toMatch(
      /await\s+import\(\s*"lottie-web\/build\/player\/lottie_light"\s*\)|import\(\s*"lottie-web\/build\/player\/lottie_light"\s*\)/,
    );
  });

  it("uses the light build, which has no expression engine (so no unsafe-eval)", () => {
    expect(source).toContain("lottie_light");
    const player = readFileSync(
      join(WEB, "node_modules", "lottie-web", "build", "player", "lottie_light.min.js"),
      "utf8",
    );
    expect(player).not.toMatch(/\beval\(|new Function\(/);
  });
});

// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * The skip link in the root layout jumps to #main-content, so every page must provide that
 * target. Otherwise keyboard users would meet a skip link that goes nowhere.
 */
const APP_DIR = fileURLToPath(new URL(".", import.meta.url));

function pageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pageFiles(path);
    return /^page\.tsx$/.test(name) ? [path] : [];
  });
}

/**
 * A page's own file, plus the files it imports from the same folder ("./View", import("./View")),
 * because a page may delegate its markup to a sibling component (the dev gallery does, so its
 * code can be left out of production builds).
 */
function pageSource(path: string): string {
  const source = readFileSync(path, "utf8");
  const importPattern = /(?:from|import\()\s*["']\.\/([A-Za-z0-9_-]+)["']/g;
  const siblings = [...source.matchAll(importPattern)].flatMap((match) => {
    const file = join(dirname(path), `${match[1]}.tsx`);
    return existsSync(file) ? [readFileSync(file, "utf8")] : [];
  });
  return [source, ...siblings].join("\n");
}

describe("skip link target", () => {
  const pages = pageFiles(APP_DIR);

  it("finds the application's pages", () => {
    expect(pages.length).toBeGreaterThanOrEqual(1);
  });

  it.each(pages.map((p) => [relative(APP_DIR, p).split(sep).join("/"), p] as const))(
    '%s has <main id="main-content">',
    (_name, path) => {
      const source = pageSource(path);
      // A page that only redirects never shows anything, so it needs no skip target.
      const onlyRedirects =
        /\bredirect\(/.test(source) && !/<main\b/.test(source) && !/\breturn\s*\(/.test(source);
      if (onlyRedirects) return;
      expect(source).toContain('id="main-content"');
    },
  );
});

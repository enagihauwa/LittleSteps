// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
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

describe("skip link target", () => {
  const pages = pageFiles(APP_DIR);

  it("finds the application's pages", () => {
    expect(pages.length).toBeGreaterThanOrEqual(1);
  });

  it.each(pages.map((p) => [relative(APP_DIR, p).split(sep).join("/"), p] as const))(
    '%s has <main id="main-content">',
    (_name, path) => {
      expect(readFileSync(path, "utf8")).toContain('id="main-content"');
    },
  );
});

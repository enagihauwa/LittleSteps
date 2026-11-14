// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Every page needs its own title (WCAG 2.4.2), set through Next's metadata. The root layout adds
 * the product name through its title template. The dev gallery is exempt (development only).
 */
const APP_DIR = fileURLToPath(new URL(".", import.meta.url));

function pageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pageFiles(path);
    return name === "page.tsx" ? [path] : [];
  });
}

const pages = pageFiles(APP_DIR)
  .map((path) => [relative(APP_DIR, path).split(sep).join("/"), path] as const)
  .filter(([name]) => !name.startsWith("dev/"));

describe("page titles", () => {
  it("finds the application's pages", () => {
    expect(pages.length).toBeGreaterThanOrEqual(5);
  });

  it.each(pages)("%s sets a title through metadata", (_name, path) => {
    expect(readFileSync(path, "utf8")).toMatch(
      /export (const metadata|async function generateMetadata)/,
    );
  });

  it("gives different pages different titles", () => {
    const titles = pages.map(([, path]) => {
      const match = /title:\s*(?:\{\s*absolute:\s*)?"([^"]+)"/.exec(readFileSync(path, "utf8"));
      return match?.[1];
    });
    expect(titles.every(Boolean)).toBe(true);
    expect(new Set(titles).size).toBe(titles.length);
  });
});

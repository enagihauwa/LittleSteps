// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Design rule: raw colour values live ONLY in styles/tokens.css. Everything else uses token
 * utilities (bg-page, text-fg, ...), so themes, contrast checks and future palette changes
 * stay in one place.
 */
const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const COLOUR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\(/g;

export function findHardcodedColours(source: string): string[] {
  return [...(source.match(HEX) ?? []), ...(source.match(COLOUR_FUNCTION) ?? [])];
}

const WEB_ROOT = fileURLToPath(new URL("..", import.meta.url));
const SKIP_DIRS = new Set(["node_modules", ".next", "coverage", ".turbo"]);
const SCANNED = /\.(?:ts|tsx|mts|js|jsx|mjs|css|mdx|html)$/;
const ALLOWED = new Set([join("styles", "tokens.css")]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return SKIP_DIRS.has(name) ? [] : sourceFiles(path);
    const rel = relative(WEB_ROOT, path);
    const isTest = /\.(?:test|spec)\.[tj]sx?$/.test(name);
    return SCANNED.test(name) && !isTest && name !== "next-env.d.ts" && !ALLOWED.has(rel)
      ? [path]
      : [];
  });
}

describe("no hard-coded colours outside the token file", () => {
  it("scans a meaningful number of source files", () => {
    expect(sourceFiles(WEB_ROOT).length).toBeGreaterThanOrEqual(10);
  });

  it("finds no hex or colour-function literals in application code", () => {
    const offenders = sourceFiles(WEB_ROOT).flatMap((file) =>
      findHardcodedColours(readFileSync(file, "utf8")).map(
        (hit) => `${relative(WEB_ROOT, file).split(sep).join("/")}: ${hit}`,
      ),
    );
    expect(offenders, "Use token utilities instead of raw colours").toEqual([]);
  });

  it("really does contain colours in the token file (the exemption is not hiding an empty scan)", () => {
    const tokens = readFileSync(join(WEB_ROOT, "styles", "tokens.css"), "utf8");
    expect(findHardcodedColours(tokens).length).toBeGreaterThan(20);
  });

  describe("scanner", () => {
    it.each([
      ['<div className="bg-[#ff0000]" />', "#ff0000"],
      ["color: #FFF;", "#FFF"],
      ["background: #1f2937aa", "#1f2937aa"],
      ["style={{ color: 'rgb(0 0 0)' }}", "rgb("],
      ["fill: hsl(120 50% 50%)", "hsl("],
      ["background: oklch(0.7 0.1 200)", "oklch("],
      ["x: color-mix(in srgb, red, blue)", "color-mix("],
    ])("flags %s", (source, expected) => {
      expect(findHardcodedColours(source)).toContain(expected);
    });

    it.each([
      '<a href="#main-content">Skip</a>',
      'className="bg-page text-fg rounded-control"',
      "const id = '#a11y-note'",
      "var(--t-page)",
      "const color = getColor(theme)",
    ])("does not flag %s", (source) => {
      expect(findHardcodedColours(source)).toEqual([]);
    });
  });
});

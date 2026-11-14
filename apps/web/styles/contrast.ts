/**
 * Design-token analysis used by the design-system tests (not imported by the running app).
 * It reads styles/tokens.css, the single source of truth, resolves the theme variables for each
 * audience and computes WCAG 2.x contrast ratios, so the colour rules are verified rather than
 * trusted.
 */

export type ThemeName = "parent" | "child";

export interface TokenBlocks {
  /** Primitives from `@theme { ... }` (palette, type, radius, ...). */
  primitives: Record<string, string>;
  /** Parent theme: `:root, [data-theme="parent"]` (also the default for everything). */
  parent: Record<string, string>;
  /** Child overrides: `[data-theme="child"]`. */
  child: Record<string, string>;
}

const stripComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, "");

function declarations(body: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const match of body.matchAll(/(--[\w-*]+)\s*:\s*([^;]+);/g)) {
    result[match[1] as string] = (match[2] as string).trim();
  }
  return result;
}

/** Splits tokens.css into its theme blocks. The file has no nested braces by design. */
export function parseTokens(css: string): TokenBlocks {
  const blocks: TokenBlocks = { primitives: {}, parent: {}, child: {} };
  for (const match of stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = (match[1] as string).trim();
    const body = declarations(match[2] as string);
    if (selector === "@theme") Object.assign(blocks.primitives, body);
    else if (selector.includes('[data-theme="child"]')) Object.assign(blocks.child, body);
    else if (selector.includes(":root") || selector.includes('[data-theme="parent"]')) {
      Object.assign(blocks.parent, body);
    }
    // "@theme inline" (utility mapping) is intentionally ignored here.
  }
  return blocks;
}

export interface Resolution {
  value: string;
  /** Every custom property followed to reach the value, in order (for policy checks). */
  chain: string[];
}

/**
 * Resolves a role such as "--t-fg" for a theme to its final value, following var() references.
 * Child lookups fall back to the parent theme (custom properties inherit), then to primitives.
 */
export function resolveToken(blocks: TokenBlocks, theme: ThemeName, name: string): Resolution {
  const chain: string[] = [];
  let current = name;
  for (let depth = 0; depth < 12; depth++) {
    chain.push(current);
    const raw =
      (theme === "child" ? blocks.child[current] : undefined) ??
      blocks.parent[current] ??
      blocks.primitives[current];
    if (raw === undefined) throw new Error(`Token ${current} is not defined (resolving ${name})`);
    const ref = /^var\((--[\w-]+)\)$/.exec(raw);
    if (!ref) return { value: raw, chain };
    current = ref[1] as string;
  }
  throw new Error(`Token reference loop or too deep while resolving ${name}`);
}

/** Parses #rgb or #rrggbb into [r, g, b] (0-255). */
export function hexToRgb(hex: string): [number, number, number] {
  const value = hex.trim().toLowerCase();
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(value);
  if (!match) throw new Error(`Not a hex colour: "${hex}"`);
  let digits = match[1] as string;
  if (digits.length === 3) digits = [...digits].map((d) => d + d).join("");
  const n = Number.parseInt(digits, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio between two colours (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return ((light as number) + 0.05) / ((dark as number) + 0.05);
}

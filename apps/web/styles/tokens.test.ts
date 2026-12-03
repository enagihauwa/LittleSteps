// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { contrastRatio, parseTokens, resolveToken, type ThemeName } from "./contrast";
import { CONTRAST_PAIRS, REQUIRED_ROLES } from "./contrast-pairs";

const read = (relative: string): string =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

const css = read("./tokens.css");
const blocks = parseTokens(css);
const THEMES: ThemeName[] = ["parent", "child"];

describe("colour contrast (WCAG 2.2 AA) for every declared pair", () => {
  for (const theme of THEMES) {
    describe(`${theme} theme`, () => {
      for (const pair of CONTRAST_PAIRS.filter((p) => p.themes.includes(theme))) {
        it(`${pair.name} meets ${pair.min}:1`, () => {
          const fg = resolveToken(blocks, theme, pair.fg).value;
          const bg = resolveToken(blocks, theme, pair.bg).value;
          const ratio = contrastRatio(fg, bg);
          expect(
            ratio,
            `${pair.name}: ${pair.fg} (${fg}) on ${pair.bg} (${bg}) is ${ratio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(pair.min);
        });
      }
    });
  }

  it("has a meaningful number of declared pairs (guards against emptying the list)", () => {
    expect(CONTRAST_PAIRS.length).toBeGreaterThanOrEqual(20);
  });
});

describe("theme completeness", () => {
  it.each(THEMES)("%s theme resolves every required role to a concrete value", (theme) => {
    for (const role of REQUIRED_ROLES) {
      expect(() => resolveToken(blocks, theme, role), `${theme}: ${role}`).not.toThrow();
    }
  });

  it("maps every Tailwind role utility to a runtime theme variable that exists", () => {
    const mappings = [...css.matchAll(/--[\w-]+:\s*var\((--t-[\w-]+)\);/g)]
      .map((m) => m[1] as string)
      .filter((name, index, all) => all.indexOf(name) === index);
    expect(mappings.length).toBeGreaterThan(20);
    for (const variable of mappings) {
      expect(
        blocks.parent[variable],
        `${variable} must be defined in the parent theme`,
      ).toBeDefined();
    }
  });

  it("only references primitives that exist", () => {
    for (const block of [blocks.parent, blocks.child]) {
      for (const [name, value] of Object.entries(block)) {
        const ref = /^var\((--[\w-]+)\)$/.exec(value);
        if (ref && !ref[1]?.startsWith("--t-")) {
          expect(blocks.primitives[ref[1] as string], `${name} -> ${ref[1]}`).toBeDefined();
        }
      }
    }
  });
});

// 2 December 2026: the owner asked for every screen to feel like a toddler app, so the grown-up
// theme now shares the child theme's page colour, rounded fonts and card corners. What still
// differs is what grown-ups and small children need differently: size of targets, roundness of
// buttons, chunky shadows and the brand shade.
describe("the child and parent treatments still differ where needs differ", () => {
  const roles = ["--t-brand", "--t-radius-control", "--t-shadow-card", "--t-touch-target"];

  it.each(roles)("%s differs between themes", (role) => {
    const parent = resolveToken(blocks, "parent", role);
    const child = resolveToken(blocks, "child", role);
    expect(child.chain.at(-1)).not.toBe(parent.chain.at(-1));
  });

  it("gives the child theme larger touch targets and rounder controls", () => {
    const px = (theme: ThemeName, role: string): number =>
      Number.parseFloat(resolveToken(blocks, theme, role).value) * 16;
    expect(px("parent", "--t-touch-target")).toBeGreaterThanOrEqual(44);
    expect(px("child", "--t-touch-target")).toBeGreaterThanOrEqual(64);
    expect(px("child", "--t-radius-control")).toBeGreaterThan(px("parent", "--t-radius-control"));
  });
});

describe("child safety in the design tokens", () => {
  it("never resolves a child theme role to the red palette", () => {
    const roles = new Set<string>([
      ...REQUIRED_ROLES,
      ...Object.keys(blocks.parent),
      ...Object.keys(blocks.child),
    ]);
    for (const role of roles) {
      if (!role.startsWith("--t-")) continue;
      const { chain } = resolveToken(blocks, "child", role);
      expect(
        chain.some((name) => name.startsWith("--color-red")),
        `child theme role ${role} resolves through the red palette (${chain.join(" > ")})`,
      ).toBe(false);
    }
  });

  it("keeps red available to the parent theme (errors and destructive actions)", () => {
    const { chain } = resolveToken(blocks, "parent", "--t-danger-fg");
    expect(chain.some((name) => name.startsWith("--color-red"))).toBe(true);
  });
});

describe("typography and sizing tokens", () => {
  it("uses the documented parent and child type scales", () => {
    const p = blocks.primitives;
    expect([
      p["--text-ui-sm"],
      p["--text-ui-base"],
      p["--text-ui-lg"],
      p["--text-ui-xl"],
      p["--text-ui-2xl"],
    ]).toEqual(["0.875rem", "1rem", "1.125rem", "1.5rem", "2rem"]);
    expect([
      p["--text-kid-body"],
      p["--text-kid-title"],
      p["--text-kid-heading"],
      p["--text-kid-display"],
      p["--text-kid-letter"],
      p["--text-kid-letter-xl"],
    ]).toEqual(["1.25rem", "1.75rem", "2.5rem", "4rem", "8rem", "12rem"]);
  });

  it("defines the documented radius scale and breakpoints", () => {
    const p = blocks.primitives;
    expect([p["--radius-sm"], p["--radius-md"], p["--radius-lg"], p["--radius-xl"]]).toEqual([
      "0.5rem",
      "1rem",
      "1.5rem",
      "2rem",
    ]);
    expect([p["--breakpoint-xs"], p["--breakpoint-2xl"]]).toEqual(["22.5rem", "90rem"]); // 360 and 1440 px
  });
});

describe("self-hosted fonts", () => {
  const globals = read("../app/globals.css");
  const packages: { family: string; cssImport: string; file: string }[] = [
    { family: "Inter Variable", cssImport: "@fontsource-variable/inter", file: "inter" },
    { family: "Nunito Variable", cssImport: "@fontsource-variable/nunito", file: "nunito" },
    { family: "Baloo 2 Variable", cssImport: "@fontsource-variable/baloo-2", file: "baloo-2" },
    { family: "Andika", cssImport: "@fontsource/andika", file: "andika" },
  ];

  it.each(packages)(
    "imports $cssImport and the package really provides '$family'",
    ({ family, cssImport }) => {
      expect(globals).toContain(`@import "${cssImport}`);
      const packageDir = fileURLToPath(new URL(`../node_modules/${cssImport}/`, import.meta.url));
      const providedCss = readFileSync(
        `${packageDir}${cssImport.includes("variable") ? "index.css" : "400.css"}`,
        "utf8",
      );
      expect(providedCss).toContain(`font-family: '${family}'`);
    },
  );

  it.each(packages)("references '$family' in a font stack token", ({ family }) => {
    expect(css).toContain(`"${family}"`);
  });

  it("does not load fonts from any external origin", () => {
    expect(globals + css).not.toMatch(/https?:\/\//);
    expect(globals + css).not.toMatch(/fonts\.googleapis|fonts\.gstatic/);
  });
});

describe("child palette and motion tokens (TKT-089)", () => {
  const docs = readFileSync(
    fileURLToPath(new URL("../../../docs/DESIGN_SYSTEM.md", import.meta.url)),
    "utf8",
  );
  const names = [
    ...css.matchAll(
      /^\s*(--(?:color-(?:rainbow|sticker|cat-bright)-[\w-]+|background-image-gradient-[\w-]+|duration-[\w-]+|ease-[\w-]+)):/gm,
    ),
  ].map((m) => m[1] as string);

  it("defines the whole set", () => {
    expect(names.length).toBeGreaterThanOrEqual(30);
  });

  it.each(names)("%s is listed in the design system spec", (name) => {
    expect(docs, `${name} must be explained in docs/DESIGN_SYSTEM.md section 17`).toContain(name);
  });

  it("gradients are built from palette tokens only (no raw colours)", () => {
    for (const match of css.matchAll(/--background-image-gradient-[\w-]+:\s*([^;]+);/g)) {
      expect(match[1]).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
    }
  });
});

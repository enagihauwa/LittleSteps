// @vitest-environment node
import { describe, expect, it } from "vitest";

import { contrastRatio, hexToRgb, parseTokens, relativeLuminance, resolveToken } from "./contrast";

describe("contrast maths", () => {
  it("matches WCAG reference values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    // #767676 on white is the well-known smallest grey that passes AA for normal text.
    expect(contrastRatio("#767676", "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#777777", "#ffffff")).toBeLessThan(4.5);
  });

  it("is symmetric and accepts shorthand hex", () => {
    expect(contrastRatio("#1f2937", "#eaf4ff")).toBeCloseTo(
      contrastRatio("#eaf4ff", "#1f2937"),
      10,
    );
    expect(contrastRatio("#fff", "#000")).toBeCloseTo(21, 5);
    expect(hexToRgb("#1D4ED8")).toEqual([29, 78, 216]);
  });

  it("orders luminance sensibly and rejects non-hex values", () => {
    expect(relativeLuminance("#ffffff")).toBeGreaterThan(relativeLuminance("#808080"));
    expect(relativeLuminance("#808080")).toBeGreaterThan(relativeLuminance("#000000"));
    expect(() => hexToRgb("red")).toThrow(/Not a hex colour/);
    expect(() => hexToRgb("rgb(0 0 0)")).toThrow();
  });

  it("detects the combinations that really do fail (the draft palette problems)", () => {
    expect(contrastRatio("#ffffff", "#3cb371")).toBeLessThan(4.5); // white on green
    expect(contrastRatio("#ffffff", "#e0509b")).toBeLessThan(4.5); // white on the original berry
    expect(contrastRatio("#1d4ed8", "#2f6fe4")).toBeLessThan(3); // focus ring directly on a blue fill
  });
});

describe("token parsing and resolution", () => {
  const css = `
    /* comment with --fake: #000000; inside */
    @theme { --color-a: #111111; --color-b: #eeeeee; --radius-md: 1rem; }
    @theme inline { --color-fg: var(--t-fg); }
    :root, [data-theme="parent"] { --t-fg: var(--color-a); --t-bg: var(--color-b); --t-r: var(--radius-md); }
    [data-theme="child"] { --t-bg: var(--color-a); }
  `;
  const blocks = parseTokens(css);

  it("splits primitives, parent and child blocks and ignores comments and the inline mapping", () => {
    expect(Object.keys(blocks.primitives).sort()).toEqual([
      "--color-a",
      "--color-b",
      "--radius-md",
    ]);
    expect(Object.keys(blocks.parent).sort()).toEqual(["--t-bg", "--t-fg", "--t-r"]);
    expect(Object.keys(blocks.child)).toEqual(["--t-bg"]);
  });

  it("resolves var() chains, with child overrides and fallback to the parent theme", () => {
    expect(resolveToken(blocks, "parent", "--t-fg").value).toBe("#111111");
    expect(resolveToken(blocks, "parent", "--t-bg").value).toBe("#eeeeee");
    expect(resolveToken(blocks, "child", "--t-bg").value).toBe("#111111"); // overridden
    expect(resolveToken(blocks, "child", "--t-fg").value).toBe("#111111"); // inherited
    expect(resolveToken(blocks, "child", "--t-fg").chain).toEqual(["--t-fg", "--color-a"]);
  });

  it("fails loudly for undefined tokens and reference loops", () => {
    expect(() => resolveToken(blocks, "parent", "--t-missing")).toThrow(/not defined/);
    const loop = parseTokens(":root { --t-x: var(--t-y); --t-y: var(--t-x); }");
    expect(() => resolveToken(loop, "parent", "--t-x")).toThrow(/loop|deep/);
  });
});

// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { findHardcodedColours } from "./colour-scan";

const read = (relative: string): string =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

const css = read("./utilities.css");
const globals = read("../app/globals.css");

describe("focus ring (WCAG 2.4.7 and 2.4.13)", () => {
  it("is loaded by the global stylesheet after the tokens", () => {
    const tokensAt = globals.indexOf('@import "../styles/tokens.css"');
    const utilitiesAt = globals.indexOf('@import "../styles/utilities.css"');
    expect(tokensAt).toBeGreaterThan(-1);
    expect(utilitiesAt).toBeGreaterThan(tokensAt);
  });

  it("is a thick (>= 3px) outline in the focus token colour with a visible gap", () => {
    const rule = /@utility focus-ring \{\s*&:focus-visible \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toMatch(/outline:\s*3px solid var\(--color-focus\)/);
    expect(rule).toMatch(/outline-offset:\s*3px/);
  });

  it("has an inset variant for clipped elements (negative offset keeps the ring visible)", () => {
    const rule = /@utility focus-ring-inset \{\s*&:focus-visible \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toMatch(/outline:\s*3px solid var\(--color-focus\)/);
    expect(rule).toMatch(/outline-offset:\s*-3px/);
  });

  it("applies to every interactive element by default, at zero specificity so utilities can override", () => {
    const selector =
      /(:where\([^)]*\)):focus-visible\s*\{\s*outline:\s*3px solid var\(--color-focus\)/.exec(
        css,
      )?.[1] ?? "";
    for (const element of [
      "a[href]",
      "button",
      "input",
      "select",
      "textarea",
      "summary",
      "[tabindex]",
    ]) {
      expect(selector, `default focus ring should cover ${element}`).toContain(element);
    }
  });

  it("does not show a ring on elements that are only focused by code (e.g. <main> after Skip link)", () => {
    expect(css).toMatch(/:where\(\[tabindex="-1"\]\):focus-visible\s*\{\s*outline:\s*none/);
  });

  it("never removes the outline from normal controls", () => {
    // The only "outline: none" allowed is the programmatic-focus rule above.
    expect((css.match(/outline:\s*none/g) ?? []).length).toBe(1);
  });
});

describe("reduced motion CSS", () => {
  it("makes animation and transitions effectively instant for the device setting", () => {
    const block = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
    expect(block).toMatch(/animation-duration:\s*0\.01ms !important/);
    expect(block).toMatch(/transition-duration:\s*0\.01ms !important/);
    expect(block).toMatch(/animation-iteration-count:\s*1 !important/);
    expect(block).toMatch(/scroll-behavior:\s*auto !important/);
  });

  it("does the same for the in-app calm mode (data-motion=reduced on <html>)", () => {
    expect(css).toMatch(/\[data-motion="reduced"\] \*,/);
    const block = /\[data-motion="reduced"\] \*,[\s\S]*?\{([\s\S]*?)\}/.exec(css)?.[1] ?? "";
    expect(block).toMatch(/animation-duration:\s*0\.01ms !important/);
    expect(block).toMatch(/transition-duration:\s*0\.01ms !important/);
  });
});

describe("design rule: no raw colours", () => {
  it("uses only token variables", () => {
    expect(findHardcodedColours(css)).toEqual([]);
  });
});

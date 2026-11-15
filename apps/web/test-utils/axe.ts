import axe, { type AxeResults, type RunOptions } from "axe-core";
import { expect } from "vitest";

/**
 * Automated accessibility checks with axe-core, for component tests.
 *
 * jsdom has no layout engine, so two things are handled differently here:
 *  - `color-contrast` is turned off. Colour contrast is covered by the token tests
 *    (styles/contrast-pairs.ts, every pair checked in both themes) and by an axe run in a real
 *    browser, which does compute colours.
 *  - `region` (all content inside landmarks) only makes sense for whole pages, so it is on only
 *    when `page: true`.
 * Everything else (names, roles, ARIA validity, labels, headings, lists, tables, duplicate ids,
 * keyboard traps, ...) runs as in a browser.
 */
export interface A11yOptions {
  /** True when the container is a whole page (adds the landmark-region rule). */
  page?: boolean;
  /** Rules to switch off for a documented reason. */
  disable?: string[];
}

export async function runAxe(container: Element, options: A11yOptions = {}): Promise<AxeResults> {
  const rules: NonNullable<RunOptions["rules"]> = {
    "color-contrast": { enabled: false },
    region: { enabled: options.page === true },
  };
  for (const id of options.disable ?? []) rules[id] = { enabled: false };
  return axe.run(container, { rules, resultTypes: ["violations"] });
}

/** Readable failure text: rule, impact, how to fix, and the offending HTML. */
export function describeViolations(results: AxeResults): string {
  return results.violations
    .map((violation) => {
      const nodes = violation.nodes
        .slice(0, 3)
        .map((node) => `    ${node.target.join(" ")}\n      ${node.html.slice(0, 140)}`)
        .join("\n");
      return `${violation.id} (${violation.impact ?? "n/a"}): ${violation.help}\n${nodes}`;
    })
    .join("\n\n");
}

/** Fails with the list of violations, or passes when axe finds none. */
export async function expectNoA11yViolations(
  container: Element,
  options: A11yOptions = {},
): Promise<void> {
  const results = await runAxe(container, options);
  expect(results.violations, describeViolations(results)).toHaveLength(0);
}

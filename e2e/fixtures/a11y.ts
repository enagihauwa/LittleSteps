import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { type Page, type TestInfo } from "@playwright/test";

import { expect } from "./index";

/**
 * Scans what is on screen with axe-core in the real browser, so colour contrast and target sizes
 * are computed (TKT-077). Findings of every impact are collected; the test fails on serious and
 * critical ones (the ticket's bar) and writes the whole list next to the test results.
 */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

export interface Finding {
  where: string;
  rule: string;
  impact: string;
  help: string;
  targets: string[];
}

export function createScanner(page: Page) {
  const findings: Finding[] = [];
  const scanned: string[] = [];
  /** Rules axe could not decide by itself: a person has to look. */
  const needsReview = new Map<string, Set<string>>();

  /** Entrance animations change opacity, which would make contrast readings meaningless. */
  async function settle() {
    await page.waitForLoadState("networkidle");
    // Until the app has started, some buttons are greyed out and then fade in (it marks the page
    // when it has): a scan in that instant reads a half-faded button.
    await page.locator("html[data-motion]").waitFor({ state: "attached" });
    await page.waitForFunction(() =>
      document
        .getAnimations()
        .every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
    );
    await page.waitForTimeout(400);
  }

  async function scan(where: string) {
    await settle();
    const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    scanned.push(where);
    for (const { id, nodes } of result.incomplete) {
      for (const node of nodes) {
        const why = [...node.any, ...node.all, ...node.none].map((c) => c.message).join("; ");
        const key = `${id} | ${node.target.join(" ")} | ${why}`;
        needsReview.set(key, (needsReview.get(key) ?? new Set()).add(where));
      }
    }
    for (const violation of result.violations) {
      findings.push({
        where,
        rule: violation.id,
        impact: violation.impact ?? "unknown",
        help: violation.help,
        targets: violation.nodes.slice(0, 4).map((n) => n.target.join(" ")),
      });
    }
  }

  function report(testInfo: TestInfo) {
    const dir = join(testInfo.config.rootDir, "..", "test-results", "a11y");
    mkdirSync(dir, { recursive: true });
    const name = `${testInfo.project.name}-${testInfo.title.replace(/[^a-z0-9]+/gi, "-")}.json`;
    writeFileSync(
      join(dir, name),
      JSON.stringify(
        {
          scanned,
          findings,
          needsReview: Object.fromEntries([...needsReview].map(([k, v]) => [k, [...v]])),
        },
        null,
        2,
      ),
    );
    const blocking = findings.filter((f) => f.impact === "serious" || f.impact === "critical");
    expect(blocking, "serious or critical accessibility violations").toEqual([]);
  }

  return { scan, report, findings };
}

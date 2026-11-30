import { mkdirSync } from "node:fs";
import { join } from "node:path";

import { type Page, type TestInfo } from "@playwright/test";

import { expect } from "./index";

/** The smallest a child's tap target may be (the design system aims for 64 px). */
export const CHILD_TARGET_PX = 48;

/**
 * Layout rules a machine can judge (TKT-078): the page never scrolls sideways, no control hangs
 * off the screen, no two controls cover each other, and (in the child area) every tap target is
 * big enough. Problems are collected over a whole test so one run shows them all, and a picture
 * of every screen is saved for a person to look at.
 */
export function createLayoutChecker(page: Page, testInfo: TestInfo) {
  const problems: string[] = [];
  const dir = join(testInfo.config.rootDir, "..", "test-results", "layout", testInfo.project.name);
  mkdirSync(dir, { recursive: true });

  async function settle() {
    await page.waitForLoadState("networkidle");
    await page.waitForFunction(() =>
      document
        .getAnimations()
        .every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
    );
    await page.waitForTimeout(300);
  }

  /** `fits`: a full-screen panel that must show everything at once, without scrolling (TKT-101). */
  async function check(name: string, options: { child?: boolean; fits?: boolean } = {}) {
    await settle();
    // Everything is judged from the top: a screen may have scrolled to the control it focused,
    // which is fine as long as what is above can still be scrolled back to.
    await page.evaluate(() => {
      window.scrollTo(0, 0);
      for (const el of document.querySelectorAll("*")) if (el.scrollTop > 0) el.scrollTop = 0;
    });
    const found = await page.evaluate(
      ({ minTarget }) => {
        const out: string[] = [];
        const doc = document.documentElement;
        const width = doc.clientWidth;
        if (doc.scrollWidth > width) {
          out.push(`scrolls sideways (${doc.scrollWidth} px wide in ${width} px)`);
        }

        // With a dialog open, only the dialog can be used.
        const root =
          document.querySelector<HTMLElement>('dialog[open], [role="dialog"]') ?? document.body;
        const selector = 'a[href], button, input, select, textarea, [role="button"]';
        const describe = (el: Element) =>
          `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? el.getAttribute("name") ?? "").trim().slice(0, 30)}"`;
        /** Inside a box that scrolls by itself (a wide table), being off screen is expected. */
        const scrollsItself = (el: Element) => {
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            if (/(auto|scroll)/.test(getComputedStyle(p).overflowX)) return true;
          }
          return false;
        };

        const controls = [...root.querySelectorAll<HTMLElement>(selector)]
          .filter((el) => !el.closest("[inert]"))
          .filter((el) => getComputedStyle(el).visibility !== "hidden")
          .map((el) => ({ el, box: el.getBoundingClientRect() }))
          // Screen-reader-only controls (the skip link, styled radios) are a pixel or so.
          .filter(({ box }) => box.width > 2 && box.height > 2);

        for (const { el, box } of controls) {
          if ((box.right > width + 1 || box.left < -1) && !scrollsItself(el)) {
            out.push(`off the screen: ${describe(el)}`);
          }
        }
        for (let i = 0; i < controls.length; i += 1) {
          for (let j = i + 1; j < controls.length; j += 1) {
            const a = controls[i]!;
            const b = controls[j]!;
            if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
            const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
            const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
            if (x > 2 && y > 2) out.push(`overlap: ${describe(a.el)} and ${describe(b.el)}`);
          }
        }
        // Above the top of the page (or of a full-screen box) nothing can be scrolled to.
        for (const el of [...root.querySelectorAll<HTMLElement>("h1, h2, h3, " + selector)]) {
          const box = el.getBoundingClientRect();
          if (box.height > 2 && box.width > 2 && box.top < -1 && !el.closest("[inert]")) {
            out.push(`cut off at the top: ${describe(el)}`);
          }
        }
        // A box too narrow to read what is typed into it.
        for (const { el, box } of controls) {
          if (el.matches('input:not([type="checkbox"], [type="radio"])') && box.width < 120) {
            out.push(`narrow text box (${Math.round(box.width)} px): ${describe(el)}`);
          }
        }
        if (minTarget) {
          for (const { el, box } of controls) {
            // A label around a control is part of what can be tapped.
            const tap = el.closest("label")?.getBoundingClientRect() ?? box;
            if (tap.width < minTarget - 0.5 || tap.height < minTarget - 0.5) {
              out.push(
                `small target ${Math.round(tap.width)}x${Math.round(tap.height)}: ${describe(el)}`,
              );
            }
          }
        }
        return out;
      },
      { minTarget: options.child ? CHILD_TARGET_PX : 0 },
    );
    if (options.fits) {
      const over = await page
        .getByRole("dialog")
        .evaluate((el) => el.scrollHeight - el.clientHeight);
      if (over > 1) found.push(`needs scrolling (${over} px more than the screen)`);
    }
    problems.push(...found.map((problem) => `${name}: ${problem}`));
    await page.screenshot({
      path: join(dir, `${name.replace(/[^a-z0-9]+/gi, "-")}.png`),
      fullPage: true,
    });
  }

  function report() {
    expect(problems, "layout problems").toEqual([]);
  }

  return { check, report, problems };
}

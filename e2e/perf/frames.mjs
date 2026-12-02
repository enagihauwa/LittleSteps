// Smoothness and memory on a slowed processor (TKT-099): plays the first lesson to its badge with
// the processor slowed 4 times, and reports how often the screen was drawn, the longest stalls and
// the memory in use. Run against the e2e servers: `node perf/frames.mjs`.
/* eslint-disable no-console -- a command-line report for a person to read */
/* global window, requestAnimationFrame -- these run inside the browser */
import { chromium } from "@playwright/test";

import { createFamily, WEB_URL } from "./session.mjs";

const family = await createFamily();
const lesson = family.lessons[0];
const browser = await chromium.launch({ args: ["--mute-audio"] });
const rows = [];
for (const [name, rate] of [
  ["normal", 1],
  ["processor 4x slower", 4],
]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  await context.addCookies(
    [...family.client.jar].map(([key, value]) => ({ name: key, value, url: WEB_URL })),
  );
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  await page.goto(`${WEB_URL}/play/${family.childId}/lessons/${lesson.id}`);
  await page.waitForLoadState("networkidle");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  await page.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (now) => {
      window.__frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  // Press Next / All done through the flashcards, then let the celebration play.
  for (let i = 0; i < 12; i += 1) {
    const next = page.getByRole("button", { name: /^(Next|All done)$/ }).first();
    if (!(await next.isVisible().catch(() => false))) break;
    if (await next.isEnabled()) await next.click();
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(3000);
  const frames = await page.evaluate(() => window.__frames);
  const metrics = Object.fromEntries(
    (await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]),
  );
  const sorted = [...frames].sort((a, b) => a - b);
  const seconds = frames.reduce((a, b) => a + b, 0) / 1000;
  rows.push({
    setting: name,
    "frames per second": Math.round(frames.length / seconds),
    "median frame ms": Math.round(sorted[Math.floor(sorted.length / 2)]),
    "worst frame ms": Math.round(sorted.at(-1)),
    "frames over 100 ms": frames.filter((f) => f > 100).length,
    "memory MB": Math.round(metrics.JSHeapUsedSize / 1048576),
  });
  await context.close();
}
await browser.close();
console.table(rows);

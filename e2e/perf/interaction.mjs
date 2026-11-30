// How long the screen takes to respond to a child's tap (TKT-079, NFR-4: at most 100 ms), with the
// processor slowed four times to stand in for a mid-range phone. Uses the browser's own event
// timing (input to next paint) on the flashcards and the child home.
// Run against the e2e servers: `node perf/interaction.mjs`.
/* eslint-disable no-console -- a command-line report for a person to read */
/* global window -- the init script and evaluate callbacks run inside the browser */
import { chromium } from "@playwright/test";

import { createFamily, WEB_URL } from "./session.mjs";

const family = await createFamily();
const lesson = family.lessons.find((l) => l.activities[0]?.type === "FLASHCARD");

const browser = await chromium.launch({ args: ["--mute-audio"] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
await context.addCookies(
  [...family.client.jar].map(([name, value]) => ({ name, value, url: WEB_URL })),
);
await context.addInitScript(() => {
  window.taps = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.name === "click") window.taps.push(entry.duration);
    }
  }).observe({ type: "event", durationThreshold: 16, buffered: true });
});
const page = await context.newPage();
const cdp = await context.newCDPSession(page);

const rows = [];
async function measure(name, path, buttons) {
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await page.goto(`${WEB_URL}${path}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: buttons[0] }).first().waitFor();
  await page.waitForTimeout(1500);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.evaluate(() => (window.taps = []));
  let tapped = 0;
  for (const label of buttons) {
    // The sound toggle is a switch; everything else is a button.
    const role = label === "switch" ? "switch" : "button";
    await page
      .getByRole(role, role === "switch" ? {} : { name: label })
      .first()
      .tap();
    tapped += 1;
    await page.waitForTimeout(700);
  }
  // Taps quicker than 16 ms are not reported at all, so they count as 16.
  const reported = await page.evaluate(() => window.taps);
  const all = [...reported, ...Array(Math.max(0, tapped - reported.length)).fill(16)].sort(
    (a, b) => a - b,
  );
  const worst = all.at(-1);
  rows.push({
    screen: name,
    taps: tapped,
    "middle ms": all[Math.floor(all.length / 2)],
    "worst ms": worst,
    budget: worst <= 100 ? "within 100" : "OVER",
  });
}

await measure("flashcards", `/play/${family.childId}/lessons/${lesson.id}`, [
  "Hear it",
  "Next",
  "Hear it",
  "Next",
  "Previous",
  "Next",
]);
await measure("child home", `/play/${family.childId}`, [
  "Say hello",
  "switch",
  "switch",
  "Say hello",
]);

await browser.close();
console.table(rows);

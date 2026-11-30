// How much JavaScript each page downloads on a first visit, gzip (TKT-079, NFR-4: child routes at
// most 200 KB). Two numbers: "start" is what the page's HTML asks for (needed to show and use it);
// "all" is everything fetched before the browser goes quiet, including code loaded ahead for later,
// such as the celebration player. The budget is held against "start".
// Run against the e2e servers: `node perf/js-size.mjs`.
/* eslint-disable no-console -- a command-line report for a person to read */
import { gzipSync } from "node:zlib";

import { chromium } from "@playwright/test";

import { createFamily, WEB_URL } from "./session.mjs";

const BUDGET_KB = 200;

const family = await createFamily();
const { childId } = family;
const lessonOf = (type) =>
  family.lessons.find((lesson) => lesson.activities[0]?.type === type) ?? family.lessons[0];

const routes = [
  ["landing", "/"],
  ["log in", "/login"],
  ["dashboard", "/dashboard"],
  ["children", "/children"],
  ["child home", `/play/${childId}`, true],
  ["child category", `/play/${childId}/categories/alphabet`, true],
  ["child lesson", `/play/${childId}/lessons/${lessonOf("FLASHCARD").id}`, true],
  ["child badges", `/play/${childId}/rewards`, true],
];

const browser = await chromium.launch(
  process.env["E2E_CHROMIUM_CHANNEL"] ? { channel: process.env["E2E_CHROMIUM_CHANNEL"] } : {},
);
const rows = [];
for (const [name, path, child] of routes) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const signedIn = !["landing", "log in"].includes(name);
  if (signedIn) {
    await context.addCookies(
      [...family.client.jar].map(([key, value]) => ({ name: key, value, url: WEB_URL })),
    );
  }
  const page = await context.newPage();
  const scripts = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script" && response.ok()) {
      scripts.push(
        response.body().then((body) => ({ url: response.url(), bytes: gzipSync(body).length })),
      );
    }
  });
  const document = await page.goto(`${WEB_URL}${path}`);
  // The old-browser polyfill (noModule) is in the HTML but modern browsers never fetch it.
  const html = (await document.text()).replace(/<script[^>]*noModule[^>]*>/gi, "");
  const atStart = new Set(
    [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => new URL(m[1], WEB_URL).href),
  );
  await page.getByRole("main").first().waitFor();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  const loaded = await Promise.all(scripts);
  const total = (list) => list.reduce((sum, script) => sum + script.bytes, 0) / 1024;
  const start = total(loaded.filter((script) => atStart.has(script.url)));
  if (start === 0) throw new Error(`${name}: no start scripts found, the measurement is broken`);
  rows.push({
    route: name,
    "start KB": Math.round(start),
    "all KB": Math.round(total(loaded)),
    files: loaded.length,
    budget: child
      ? start <= BUDGET_KB
        ? "within 200"
        : `OVER by ${Math.round(start - BUDGET_KB)}`
      : "",
  });
  await context.close();
}
await browser.close();
console.table(rows);

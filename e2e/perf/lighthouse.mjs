// Lighthouse on its mobile profile (simulated slow 4G and a slowed processor) for the landing page,
// the child home and a lesson (TKT-079, NFR-4: child screens LCP at most 2.5 s). Three runs each,
// the middle one reported. Lighthouse is not a project dependency: it is fetched, at a pinned
// version, by `pnpm dlx`, with its error reporting off. Run against the e2e servers:
// `node perf/lighthouse.mjs`.
/* eslint-disable no-console -- a command-line report for a person to read */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "@playwright/test";

import { createFamily, WEB_URL } from "./session.mjs";

const VERSION = "13.6.0";
const RUNS = Number(process.env["PERF_RUNS"] ?? 3);

const family = await createFamily();
const lesson = family.lessons.find((l) => l.activities[0]?.type === "FLASHCARD");
const dir = mkdtempSync(join(tmpdir(), "littlesteps-lh-"));
const headers = join(dir, "headers.json");
writeFileSync(
  headers,
  JSON.stringify({ Cookie: [...family.client.jar].map(([k, v]) => `${k}=${v}`).join("; ") }),
);

const pages = [
  ["landing", "/", false],
  ["child home", `/play/${family.childId}`, true],
  ["child lesson", `/play/${family.childId}/lessons/${lesson.id}`, true],
];

const rows = [];
// PERF_PAGE="child lesson" measures one page only.
const only = process.env["PERF_PAGE"];
for (const [name, path, signedIn] of pages.filter(([n]) => !only || n === only)) {
  const results = [];
  for (let run = 0; run < RUNS; run += 1) {
    const report = join(dir, `${rows.length}-${run}.json`);
    const args = [
      "dlx",
      `lighthouse@${VERSION}`,
      `${WEB_URL}${path}`,
      "--quiet",
      "--no-enable-error-reporting",
      "--only-categories=performance",
      // PERF_THROTTLING=devtools really slows the network and processor, instead of estimating.
      ...(process.env["PERF_THROTTLING"]
        ? [`--throttling-method=${process.env["PERF_THROTTLING"]}`]
        : []),
      "--output=json",
      `--output-path=${report}`,
      '--chrome-flags="--headless=new --mute-audio"',
      ...(signedIn ? [`--extra-headers=${headers}`] : []),
    ];
    // On Windows Lighthouse can fail while deleting Chrome's profile after the report is written,
    // so the report, not the exit code, says whether the run worked.
    const out = spawnSync("pnpm", args, {
      shell: process.platform === "win32",
      encoding: "utf8",
      env: { ...process.env, CHROME_PATH: chromium.executablePath() },
    });
    if (!existsSync(report)) throw new Error(`Lighthouse failed for ${name}:\n${out.stderr}`);
    const json = JSON.parse(readFileSync(report, "utf8"));
    const landed = new URL(json.finalDisplayedUrl).pathname;
    if (landed !== path) throw new Error(`${name}: ended up on ${landed}, not measured`);
    const value = (id) => json.audits[id].numericValue;
    results.push({
      score: json.categories.performance.score * 100,
      fcp: value("first-contentful-paint"),
      lcp: value("largest-contentful-paint"),
      tbt: value("total-blocking-time"),
      cls: value("cumulative-layout-shift"),
    });
  }
  results.sort((a, b) => a.lcp - b.lcp);
  const middle = results[Math.floor(results.length / 2)];
  rows.push({
    page: name,
    score: Math.round(middle.score),
    "FCP s": (middle.fcp / 1000).toFixed(1),
    "LCP s": (middle.lcp / 1000).toFixed(1),
    "LCP range": `${(results[0].lcp / 1000).toFixed(1)}-${(results.at(-1).lcp / 1000).toFixed(1)}`,
    "TBT ms": Math.round(middle.tbt),
    CLS: middle.cls.toFixed(3),
    budget: signedIn ? (middle.lcp <= 2500 ? "within 2.5 s" : "OVER") : "",
  });
}
console.table(rows);
// PERF_KEEP_REPORTS=1 keeps the full reports (they hold the throwaway cookie) to dig into.
if (process.env["PERF_KEEP_REPORTS"]) console.log(`reports: ${dir}`);
else rmSync(dir, { recursive: true, force: true });

// Response times of the read endpoints under light load (TKT-079, NFR-4: p95 at most 300 ms).
// Ten requests at a time, through the web app's proxy as a browser would, for a child with a long
// history. Run against the e2e servers (their rate limits are raised): `node perf/api-load.mjs`.
/* eslint-disable no-console -- a command-line report for a person to read */
import { createFamily } from "./session.mjs";

const CONCURRENCY = Number(process.env["PERF_CONCURRENCY"] ?? 10);
const REQUESTS = Number(process.env["PERF_REQUESTS"] ?? 300);
const ATTEMPTS = Number(process.env["PERF_ATTEMPTS"] ?? 400);
const BUDGET_MS = 300;

process.stdout.write(`making a child with ${ATTEMPTS} finished activities...\n`);
const family = await createFamily(ATTEMPTS);
const { client, childId, lessons } = family;
const child = `/api/v1/children/${childId}`;

const endpoints = [
  ["me", "/api/v1/me"],
  ["children", "/api/v1/children"],
  ["categories", `${child}/categories`],
  ["lessons of a category", `${child}/categories/alphabet/lessons`],
  ["one lesson", `/api/v1/lessons/${lessons[0].id}`],
  ["one activity", `/api/v1/activities/${lessons[0].activities[0].id}`],
  ["progress", `${child}/progress`],
  ["rewards", `${child}/rewards`],
  ["dashboard summary", `${child}/dashboard/summary`],
  ["dashboard history", `${child}/dashboard/history?page=1&pageSize=20`],
  ["dashboard practice", `${child}/dashboard/practice`],
];

const percentile = (sorted, p) =>
  sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];

const rows = [];
for (const [name, path] of endpoints) {
  const times = [];
  let failed = 0;
  let next = 0;
  const startedAll = performance.now();
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < REQUESTS) {
        next += 1;
        const started = performance.now();
        const response = await client.call(path);
        await response.arrayBuffer();
        times.push(performance.now() - started);
        if (!response.ok) failed += 1;
      }
    }),
  );
  const seconds = (performance.now() - startedAll) / 1000;
  times.sort((a, b) => a - b);
  const p95 = percentile(times, 0.95);
  rows.push({
    endpoint: name,
    "p50 ms": Math.round(percentile(times, 0.5)),
    "p95 ms": Math.round(p95),
    "p99 ms": Math.round(percentile(times, 0.99)),
    "per second": Math.round(times.length / seconds),
    failed,
    budget: p95 <= BUDGET_MS && failed === 0 ? "within 300" : "OVER",
  });
}
console.table(rows);

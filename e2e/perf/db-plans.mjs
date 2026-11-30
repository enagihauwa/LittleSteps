// The database's own plans for the queries behind the parent dashboard and the child screens
// (TKT-079): fills the throwaway e2e database with many families' history, has PostgreSQL log the
// plan of every query the API really runs (auto_explain, for that database only), and summarises
// them. Run against the e2e servers on the development PostgreSQL container: `node perf/db-plans.mjs`.
/* eslint-disable no-console -- a command-line report for a person to read */
import { execFileSync } from "node:child_process";

import pg from "pg";

import { createFamily } from "./session.mjs";

const DATABASE = process.env["E2E_DATABASE_NAME"] ?? "littlesteps_e2e";
const CONTAINER = process.env["PERF_PG_CONTAINER"] ?? "littlesteps-postgres-1";
const OTHER_CHILDREN = 200;
if (!DATABASE.endsWith("_e2e")) throw new Error("only ever the throwaway e2e database");

const url = new URL(
  process.env["E2E_ADMIN_DATABASE_URL"] ??
    "postgresql://littlesteps:littlesteps_dev_only@localhost:5442/postgres",
);
url.pathname = `/${DATABASE}`;

const family = await createFamily(400);
const db = new pg.Client({ connectionString: url.toString() });
await db.connect();

// Other families, so that "this child's rows" are a small part of each table: each gets a copy of
// the test child's history.
await db.query(
  `WITH parents AS (
     INSERT INTO "Parent" (email, "passwordHash", "displayName", "updatedAt")
     SELECT 'bulk-' || gen_random_uuid() || '@littlesteps.local', 'not-a-password', 'Bulk', now()
     FROM generate_series(1, $2) RETURNING id
   ), children AS (
     INSERT INTO "Child" ("parentId", nickname, "ageGroup", "avatarKey", "updatedAt")
     SELECT id, 'Bulk', 'AGE_5', 'fox', now() FROM parents RETURNING id
   ), attempts AS (
     INSERT INTO "ActivityAttempt" ("childId", "activityId", "lessonId", status, stars,
       "correctCount", "totalQuestions", "hintsUsed", retries, "startedAt", "completedAt")
     SELECT c.id, a."activityId", a."lessonId", a.status, a.stars, a."correctCount",
       a."totalQuestions", a."hintsUsed", a.retries, a."startedAt", a."completedAt"
     FROM children c CROSS JOIN "ActivityAttempt" a WHERE a."childId" = $1
   )
   INSERT INTO "Progress" ("childId", "lessonId", status, "bestStars", "completedAt",
     "lastPlayedAt", "updatedAt")
   SELECT c.id, p."lessonId", p.status, p."bestStars", p."completedAt", p."lastPlayedAt", now()
   FROM children c CROSS JOIN "Progress" p WHERE p."childId" = $1`,
  [family.childId, OTHER_CHILDREN],
);
await db.query("ANALYZE");
const { rows: sizes } = await db.query(
  `SELECT (SELECT count(*) FROM "ActivityAttempt")::int AS attempts,
          (SELECT count(*) FROM "Progress")::int AS progress,
          (SELECT count(*) FROM "Child")::int AS children`,
);
console.log("rows:", sizes[0]);

const child = `/api/v1/children/${family.childId}`;
const endpoints = {
  "dashboard summary": `${child}/dashboard/summary`,
  "dashboard history": `${child}/dashboard/history?page=1&pageSize=20`,
  "dashboard practice": `${child}/dashboard/practice`,
  progress: `${child}/progress`,
  categories: `${child}/categories`,
};

const settings = {
  session_preload_libraries: "'auto_explain'",
  "auto_explain.log_min_duration": "0",
  "auto_explain.log_analyze": "on",
};
try {
  for (const [name, value] of Object.entries(settings)) {
    await db.query(`ALTER DATABASE "${DATABASE}" SET ${name} = ${value}`);
  }
  // The settings apply to new connections: let the API's idle ones close first.
  await new Promise((resolve) => setTimeout(resolve, 15_000));

  const rows = [];
  for (const [name, path] of Object.entries(endpoints)) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const since = new Date().toISOString();
    await family.client.json(path);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const log = execFileSync("docker", ["logs", "--since", since, CONTAINER], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 50 * 1024 * 1024,
    });
    // PostgreSQL logs to stderr, which execFileSync only returns on request.
    const errors = execFileSync("sh", ["-c", `docker logs --since ${since} ${CONTAINER} 2>&1`], {
      encoding: "utf8",
      maxBuffer: 50 * 1024 * 1024,
    });
    const plans = (log + errors).split(/(?=duration: [\d.]+ ms\s+plan:)/).slice(1);
    const times = plans.map((plan) => Number(/duration: ([\d.]+) ms/.exec(plan)[1]));
    const scans = new Set(
      plans.flatMap((plan) => [...plan.matchAll(/Seq Scan on "?(\w+)"?/g)].map((m) => m[1])),
    );
    rows.push({
      endpoint: name,
      queries: plans.length,
      "total ms": Number(times.reduce((a, b) => a + b, 0).toFixed(1)),
      "slowest ms": Number(Math.max(0, ...times).toFixed(1)),
      "whole-table scans": [...scans].join(", ") || "none",
    });
    if (process.env["PERF_SHOW_PLANS"]) console.log(`--- ${name}\n${plans.join("")}`);
  }
  console.table(rows);
} finally {
  for (const name of Object.keys(settings)) {
    await db.query(`ALTER DATABASE "${DATABASE}" RESET ${name}`);
  }
  await db.end();
}

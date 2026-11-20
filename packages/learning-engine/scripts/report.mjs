// Prints the simulation results as markdown tables (docs/ARCHITECTURE.md, "Simulation results").
// Run after a build: pnpm --filter @littlesteps/learning-engine report
import { LEARNERS, simulate, testCatalogue } from "../dist/index.js";

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const SESSIONS = 40;
const avg = (xs) =>
  xs.filter((x) => x !== null && x !== undefined).reduce((a, b) => a + b, 0) /
  Math.max(1, xs.filter((x) => x !== null && x !== undefined).length);
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const bucket = (r, levels) =>
  avg(levels.map((l) => r.inclusionByConfidence[l]).filter((v) => v !== undefined));
const pct = (x) => `${(x * 100).toFixed(0)}%`;

const rows = Object.entries(LEARNERS).map(([name, learner]) => {
  const runs = SEEDS.map((seed) =>
    simulate({ catalogue: testCatalogue(), learner, sessions: SESSIONS, seed }),
  );
  const lengths = runs.flatMap((r) => r.logs.map((l) => l.length));
  return {
    name,
    runs,
    coverage: median(runs.map((r) => r.coverageDay ?? 99)),
    repeats: runs.reduce((a, r) => a + r.immediateRepeats, 0),
    problems: runs.reduce((a, r) => a + r.planProblems.length, 0),
    minLen: Math.min(...lengths),
    maxLen: Math.max(...lengths),
    meanLen: avg(lengths),
    firstNew: [0, 1, 2, 3, 4].map((d) => avg(runs.map((r) => r.logs[d].newCount))),
    early: avg(runs.map((r) => r.logs.filter((l) => l.endedEarly).length / SESSIONS)),
    gapPerfect: avg(runs.map((r) => r.gapAfterPerfect)),
    gapStruggle: avg(runs.map((r) => r.gapAfterStruggle)),
    low: avg(runs.map((r) => bucket(r, [0, 1]))),
    mid: avg(runs.map((r) => bucket(r, [2]))),
    high: avg(runs.map((r) => bucket(r, [3, 4]))),
    conf: avg(runs.map((r) => r.meanConfidence)),
    secure: avg(runs.map((r) => r.shareSecure)),
  };
});

const out = [];
out.push(
  `Simulated learners over ${SESSIONS} daily sessions, ${SEEDS.length} seeds each, on the 24-item test catalogue.\n`,
);
out.push(
  "| Learner | Median day all 24 items seen | Immediate repeats | Plan rule problems | Questions per session (min / mean / max) | Sessions ended early | New items, sessions 1 to 5 |",
);
out.push("| --- | --- | --- | --- | --- | --- | --- |");
for (const r of rows) {
  out.push(
    `| ${r.name} | ${r.coverage} | ${r.repeats} | ${r.problems} | ${r.minLen} / ${r.meanLen.toFixed(1)} / ${r.maxLen} | ${pct(r.early)} | ${r.firstNew.map((n) => n.toFixed(1)).join(", ")} |`,
  );
}
out.push("");
out.push(
  "| Learner | Days until an item returns after a perfect answer | ...after a struggle | Share of sessions an item is in, confidence 0-1 | confidence 2 | confidence 3-4 | Mean confidence at the end | Items secure (3-4) at the end |",
);
out.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
for (const r of rows) {
  out.push(
    `| ${r.name} | ${r.gapPerfect.toFixed(1)} | ${r.gapStruggle.toFixed(1)} | ${pct(r.low)} | ${pct(r.mid)} | ${pct(r.high)} | ${r.conf.toFixed(2)} | ${pct(r.secure)} |`,
  );
}
process.stdout.write(out.join("\n") + "\n");

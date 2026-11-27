// Stops the servers a run left behind with E2E_KEEP_SERVERS=1: the processes it wrote down, and
// what they started. Nothing else is touched.
//
// A process id alone is not proof: after a restart the system may give the same number to someone
// else's program. So each one is stopped only if the process with that id started when we started
// ours. Anything else is left alone.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const say = (text) => process.stdout.write(`${text}\n`);
const windows = process.platform === "win32";

/** When the process with this id started (ms since 1970), or null if there is none. */
function startedAt(pid) {
  try {
    const out = windows
      ? execFileSync("powershell", [
          "-NoProfile",
          "-Command",
          `([DateTimeOffset](Get-Process -Id ${pid} -ErrorAction Stop).StartTime).ToUnixTimeMilliseconds()`,
        ])
      : execFileSync("ps", ["-o", "lstart=", "-p", String(pid)]);
    const text = out.toString().trim();
    const at = windows ? Number(text) : Date.parse(text);
    return Number.isFinite(at) ? at : null;
  } catch {
    return null;
  }
}

const file = join(dirname(fileURLToPath(import.meta.url)), ".servers.json");
if (!existsSync(file)) {
  say("No kept e2e servers are recorded.");
  process.exit(0);
}
const recorded = Object.entries(JSON.parse(readFileSync(file, "utf8")));
for (const [name, entry] of recorded) {
  const { pid, startedAt: expected } = entry ?? {};
  if (!Number.isInteger(pid) || !Number.isFinite(expected)) {
    say(`${name}: the record is not usable, nothing stopped`);
    continue;
  }
  const actual = startedAt(pid);
  if (actual === null) {
    say(`${name} (${pid}): already gone`);
    continue;
  }
  if (Math.abs(actual - expected) > 5000) {
    say(`${name} (${pid}): that id now belongs to another program, left alone`);
    continue;
  }
  try {
    if (windows) execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    else process.kill(-pid, "SIGTERM");
    say(`${name} (${pid}): stopped`);
  } catch {
    say(`${name} (${pid}): could not be stopped`);
  }
}
rmSync(file);

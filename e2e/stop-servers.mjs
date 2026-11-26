// Stops the servers a run left behind with E2E_KEEP_SERVERS=1: exactly the two process ids it
// wrote down, and what they started. Nothing else is touched.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const say = (text) => process.stdout.write(`${text}\n`);

const file = join(dirname(fileURLToPath(import.meta.url)), ".servers.json");
if (!existsSync(file)) {
  say("No kept e2e servers are recorded.");
  process.exit(0);
}
const pids = Object.values(JSON.parse(readFileSync(file, "utf8"))).filter(Number.isInteger);
for (const pid of pids) {
  try {
    if (process.platform === "win32") {
      execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      process.kill(-pid, "SIGTERM");
    }
    say(`Stopped ${pid}`);
  } catch {
    say(`${pid} was already gone`);
  }
}
rmSync(file);

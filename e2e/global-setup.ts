import { type ChildProcess, execFileSync, spawn, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { connect } from "node:net";
import { resolve } from "node:path";

import { Client } from "pg";

import { API_URL, assertSafeE2eDatabase, E2E, e2eDatabaseUrl, WEB_URL } from "./config";

const ROOT = resolve(__dirname, "..");
const API_DIR = resolve(ROOT, "apps/api");
const WEB_DIR = resolve(ROOT, "apps/web");
const IS_WINDOWS = process.platform === "win32";
const PNPM = IS_WINDOWS ? "pnpm.cmd" : "pnpm";

const started: ChildProcess[] = [];
/** When each was started, so a later stop can tell it apart from a reused process id. */
const startTimes = new Map<ChildProcess, number>();

const log = (message: string) => process.stdout.write(`[e2e] ${message}\n`);

/** Runs a command to completion, showing its output only if it fails. */
function run(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv = {}) {
  // On Windows a .cmd file needs a shell; one command string avoids passing arguments through it.
  const viaShell = IS_WINDOWS && command.endsWith(".cmd");
  const result = viaShell
    ? spawnSync([command, ...args].join(" "), {
        cwd,
        env: { ...process.env, ...env },
        encoding: "utf8",
        shell: true,
      })
    : spawnSync(command, args, { cwd, env: { ...process.env, ...env }, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} failed (exit ${result.status}):\n${result.stdout}\n${result.stderr}`,
    );
  }
}

/** True when something already listens on the port. We never stop what we did not start. */
function portInUse(port: number): Promise<boolean> {
  return new Promise((resolvePort) => {
    const socket = connect({ port, host: "127.0.0.1" });
    socket.once("connect", () => {
      socket.destroy();
      resolvePort(true);
    });
    socket.once("error", () => resolvePort(false));
  });
}

async function assertPortsFree(): Promise<void> {
  for (const port of [E2E.apiPort, E2E.webPort]) {
    if (await portInUse(port)) {
      throw new Error(
        `Port ${port} is already in use. The end-to-end tests start their own servers and never ` +
          `stop anyone else's. Free the port, or set E2E_API_PORT / E2E_WEB_PORT.`,
      );
    }
  }
}

/** A new, empty database with every migration applied and the learning content seeded. */
async function prepareDatabase(): Promise<void> {
  assertSafeE2eDatabase();
  const admin = new Client({ connectionString: E2E.adminDatabaseUrl });
  await admin.connect();
  try {
    const name = `"${E2E.databaseName}"`; // checked by assertSafeE2eDatabase: letters, digits, _e2e
    await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${name}`);
  } finally {
    await admin.end();
  }
  const prismaCli = createRequire(resolve(ROOT, "package.json")).resolve("prisma/build/index.js");
  run(process.execPath, [prismaCli, "migrate", "deploy"], ROOT, {
    DATABASE_URL: e2eDatabaseUrl(),
  });
  run(PNPM, ["--filter", "@littlesteps/api", "seed"], ROOT, { DATABASE_URL: e2eDatabaseUrl() });
}

function apiEnv(): NodeJS.ProcessEnv {
  return {
    NODE_ENV: "development",
    PORT: String(E2E.apiPort),
    LOG_LEVEL: "warn",
    WEB_BASE_URL: WEB_URL,
    DATABASE_URL: e2eDatabaseUrl(),
    JWT_ACCESS_SECRET: E2E.jwtSecret,
    // Plain http on localhost: a Secure cookie would not be accepted by every browser.
    COOKIE_SECURE: "false",
    // Many tests register parents from one address; the throttling itself has its own tests.
    RATE_LIMIT_SCALE: "1000",
    TRUST_PROXY: "0",
    MAIL_HOST: "localhost",
    MAIL_PORT: String(E2E.mailSmtpPort),
    MAIL_FROM: "LittleSteps E2E <e2e@littlesteps.local>",
  };
}

const KEEP = process.env["E2E_KEEP_SERVERS"] === "1";
const REUSE = process.env["E2E_REUSE_SERVERS"] === "1";
export const SERVERS_FILE = resolve(__dirname, ".servers.json");

function start(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv) {
  const child = spawn(command, args, {
    cwd,
    env: { ...process.env, ...env },
    // Servers that are kept for the next run must not depend on this process's output.
    stdio: KEEP ? "ignore" : ["ignore", "inherit", "inherit"],
    // On Linux and macOS a new process group lets us stop the whole tree afterwards.
    detached: KEEP || !IS_WINDOWS,
  });
  if (KEEP) child.unref();
  started.push(child);
  startTimes.set(child, Date.now());
  return child;
}

async function waitFor(url: string, child: ChildProcess, name: string): Promise<void> {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`${name} stopped early (exit ${child.exitCode})`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${name} did not become ready at ${url} within 2 minutes`);
}

/** Stops only the processes this run started, with everything they started in turn. */
function stopAll(): void {
  for (const child of started) {
    if (child.pid === undefined || child.exitCode !== null) continue;
    try {
      if (IS_WINDOWS) {
        execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      } else {
        process.kill(-child.pid, "SIGTERM");
      }
    } catch {
      // already gone
    }
  }
  started.length = 0;
}

/**
 * Before any test: check the ports are free, make a fresh e2e database (migrate and seed), build
 * and start the API and the web app (a production build, so the strict security headers apply),
 * and wait until both answer. The returned function stops them again. Nothing else on the
 * machine is touched.
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  if (REUSE) {
    // Developer shortcut: use the servers an earlier run left behind with E2E_KEEP_SERVERS=1
    // (on this run's own ports only). Nothing is built, prepared or stopped.
    for (const url of [`${API_URL}/api/v1/health`, `${WEB_URL}/login`]) {
      const ok = await fetch(url).then(
        (r) => r.ok,
        () => false,
      );
      if (!ok) {
        throw new Error(
          `E2E_REUSE_SERVERS=1 but ${url} does not answer. Run once with E2E_KEEP_SERVERS=1.`,
        );
      }
    }
    log("reusing the running e2e servers");
    return async () => undefined;
  }
  await assertPortsFree();
  try {
    // First of all: seeding the database and building the API both need the shared package, and a
    // fresh checkout (CI) has never built it.
    log("building the shared package");
    run(PNPM, ["--filter", "@littlesteps/shared", "build"], ROOT);

    log("preparing the e2e database");
    await prepareDatabase();

    log("building the API");
    run(PNPM, ["--filter", "@littlesteps/api", "build"], ROOT);
    log(`starting the API on ${API_URL}`);
    const api = start(process.execPath, ["dist/main.js"], API_DIR, apiEnv());
    await waitFor(`${API_URL}/api/v1/health`, api, "the API");

    log("building the web app (this takes a minute)");
    // The proxy target is baked into the build, so it must be built for this API.
    run(PNPM, ["--filter", "@littlesteps/web", "build"], ROOT, { API_PROXY_TARGET: API_URL });
    log(`starting the web app on ${WEB_URL}`);
    const nextBin = createRequire(resolve(WEB_DIR, "package.json")).resolve("next/dist/bin/next");
    const web = start(
      process.execPath,
      [nextBin, "start", "--port", String(E2E.webPort), "--hostname", "localhost"],
      WEB_DIR,
      { API_PROXY_TARGET: API_URL },
    );
    await waitFor(`${WEB_URL}/login`, web, "the web app");
    if (KEEP) {
      const record = (child: ChildProcess) => ({
        pid: child.pid,
        startedAt: startTimes.get(child),
      });
      writeFileSync(SERVERS_FILE, JSON.stringify({ api: record(api), web: record(web) }));
      log(
        `keeping the servers running (stop them with: pnpm --filter @littlesteps/e2e stop-servers)`,
      );
    }
    log("ready");
  } catch (error) {
    stopAll();
    throw error;
  }
  return async () => {
    if (KEEP) return;
    log("stopping the servers this run started");
    stopAll();
  };
}

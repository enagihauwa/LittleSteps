import { defineConfig, devices } from "@playwright/test";

import { WEB_URL } from "./config";

/**
 * End-to-end tests (TKT-073). `global-setup.ts` prepares a fresh database and starts the API and
 * the web app on their own ports; the tests then drive real browsers against them.
 *
 * Projects: desktop Chromium and WebKit, and two phone-sized ones (Chromium with a Pixel 7 and
 * WebKit with an iPhone 14). WebKit here is Playwright's build of the Safari engine: it is a
 * good stand-in, **not** a real iPhone or iPad (touch drag and speech still need a real device).
 *
 * When a test fails, a trace (with a timeline, network and DOM snapshots), a screenshot and the
 * HTML report are kept in `test-results/` and `playwright-report/`.
 */
/**
 * Optional: run the Chromium projects in an installed browser instead of Playwright's own
 * download, for example `E2E_CHROMIUM_CHANNEL=msedge` on a machine where the download is slow.
 * CI leaves it unset and uses Playwright's Chromium.
 */
const channel = process.env["E2E_CHROMIUM_CHANNEL"];
const chromium = channel ? { channel } : {};

/** The layout checks (TKT-078) run at these sizes only; the other projects leave them out. */
const SIZES = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];
const LAYOUT = /layout.spec.ts/;

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  globalSetup: "./global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 1 : 0,
  // Argon2 hashing and a shared database: a few workers are plenty.
  workers: 2,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: process.env["CI"]
    ? [["list"], ["html", { open: "never" }], ["github"]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: WEB_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    { name: "chromium", testIgnore: LAYOUT, use: { ...devices["Desktop Chrome"], ...chromium } },
    { name: "webkit", testIgnore: LAYOUT, use: { ...devices["Desktop Safari"] } },
    { name: "mobile-chrome", testIgnore: LAYOUT, use: { ...devices["Pixel 7"], ...chromium } },
    { name: "mobile-safari", testIgnore: LAYOUT, use: { ...devices["iPhone 14"] } },
    ...SIZES.map(({ width, height }) => ({
      name: `size-${width}x${height}`,
      testMatch: LAYOUT,
      use: {
        ...devices["Desktop Chrome"],
        ...chromium,
        viewport: { width, height },
        // Phones and tablets are touched, not pointed at.
        hasTouch: width < 1025,
      },
    })),
  ],
});

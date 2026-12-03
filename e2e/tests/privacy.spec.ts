import { type BrowserContext, type Page } from "@playwright/test";

import { WEB_URL } from "../config";
import {
  createChild,
  deleteAccount,
  expect,
  registerThroughApi,
  test,
  uniqueParent,
} from "../fixtures";
import { activityOf, allLessons, METHODS, playActivity } from "../fixtures/games";

/**
 * What leaves the browser and what stays in it (TKT-081, docs/PRIVACY_REVIEW.md): every request
 * goes to the app's own address, and the cookies and browser storage are exactly the ones the
 * privacy notice describes. A change that adds any of these must change the notice first.
 */
const COOKIES = ["ls_at", "ls_rt"];
const STORAGE_KEYS = ["littlesteps.dashboard.child", "ls.calmMode", "ls.soundMuted"];

/** Records every request, and says which ones went anywhere else. */
function watchRequests(context: BrowserContext) {
  const own = new URL(WEB_URL).origin;
  const seen: string[] = [];
  const elsewhere: string[] = [];
  context.on("request", (request) => {
    const url = new URL(request.url());
    seen.push(url.pathname);
    // `data:` and `blob:` addresses never leave the browser.
    if (!["data:", "blob:"].includes(url.protocol) && url.origin !== own) {
      elsewhere.push(url.href);
    }
  });
  return { seen, elsewhere };
}

/** Every link on screen stays inside the app. */
async function linksLeavingTheApp(page: Page) {
  return page
    .locator("a[href]")
    .evaluateAll((links) =>
      links
        .map((a) => (a as HTMLAnchorElement).href)
        .filter((href) => new URL(href).origin !== window.location.origin),
    );
}

test("the check notices a request or link to somewhere else", async ({ page, context }) => {
  const requests = watchRequests(context);
  await context.route("https://elsewhere.invalid/**", (route) => route.abort());
  // A navigation, which the content security policy does not stop (in a tab of its own).
  const other = await context.newPage();
  await other.goto("https://elsewhere.invalid/page").catch(() => undefined);
  await other.close();
  expect(requests.elsewhere).toEqual(["https://elsewhere.invalid/page"]);

  await page.goto("/");
  await page.getByRole("main").evaluate((main) => {
    main.insertAdjacentHTML("beforeend", '<a href="https://elsewhere.invalid/x">out</a>');
  });
  expect(await linksLeavingTheApp(page)).toEqual(["https://elsewhere.invalid/x"]);
});

test("a child playing sends nothing anywhere else, and no link leads out", async ({
  page,
  context,
  parent,
}) => {
  void parent;
  test.setTimeout(240_000);
  const requests = watchRequests(context);
  const child = await createChild(context.request, "Max", "AGE_5");
  const lessons = await allLessons(context.request, child.id);

  const outward: string[] = [];
  for (const path of ["", "/rewards", "/categories/alphabet", "/categories/animals"]) {
    await page.goto(`/play/${child.id}${path}`);
    await page.waitForLoadState("networkidle");
    outward.push(...(await linksLeavingTheApp(page)));
  }
  // One lesson of every kind of game, played to the end (the celebrations and badges too).
  const wanted = new Set(Object.keys(METHODS));
  for (const lesson of lessons) {
    if (!lesson.activities.some((a) => wanted.has(a.type))) continue;
    await page.goto(`/play/${child.id}/lessons/${lesson.id}`);
    for (const summary of lesson.activities) {
      const activity = await activityOf(context.request, summary.id);
      await expect(page.getByText(activity.title, { exact: true }).first()).toBeVisible();
      wanted.delete(activity.type);
      await playActivity(page, activity, "tap");
      outward.push(...(await linksLeavingTheApp(page)));
    }
    await expect(page.getByRole("heading", { name: "Lesson complete!" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    if (wanted.size === 0) break;
  }
  expect([...wanted], "every game type was played").toEqual([]);

  expect(requests.seen.length).toBeGreaterThan(20);
  expect(requests.elsewhere).toEqual([]);
  expect(outward).toEqual([]);
});

test("cookies and browser storage are the ones the privacy notice describes", async ({
  page,
  context,
  child,
  browserName,
}) => {
  const requests = watchRequests(context);
  // Use everything that remembers something: a sound switch, calm mode, the dashboard's child.
  await page.goto(`/play/${child.id}`);
  await page.getByRole("switch").first().click();
  await page.goto("/settings");
  await page.getByRole("checkbox", { name: /Calm mode/ }).check();
  await createChild(context.request, "Leo");
  await page.goto("/dashboard");
  await page.getByRole("radio", { name: "Leo" }).check({ force: true });
  await page.waitForLoadState("networkidle");

  const cookies = await context.cookies();
  expect(cookies.map((c) => c.name).sort()).toEqual(COOKIES);
  for (const cookie of cookies) {
    expect(cookie.httpOnly, `${cookie.name} is hidden from scripts`).toBe(true);
    // Playwright's WebKit on Windows reports "None" for every cookie; the header itself is
    // checked by the API tests.
    if (browserName === "chromium") expect(cookie.sameSite).toBe("Lax");
  }
  const stored = await page.evaluate(async () => ({
    local: Object.keys(window.localStorage).sort(),
    session: Object.keys(window.sessionStorage),
    databases: (await window.indexedDB.databases?.())?.map((d) => d.name) ?? [],
    caches: "caches" in window ? await window.caches.keys() : [],
    workers: (await navigator.serviceWorker?.getRegistrations())?.length ?? 0,
  }));
  expect(stored).toEqual({
    local: STORAGE_KEYS,
    session: [],
    databases: [],
    caches: [],
    workers: 0,
  });
  expect(requests.elsewhere).toEqual([]);
});

// TKT-102: the server now puts a child's data into the page, so the page itself needs guarding.
test("a child's page is never stored, and shows nothing of another family's child", async ({
  context,
  browser,
  parent,
}) => {
  void parent;
  const child = await createChild(context.request, "Zebedeequill");
  const own = await context.request.get(`/play/${child.id}`);
  expect(own.headers()["cache-control"]).toContain("no-store");
  expect(await own.text()).toContain("Zebedeequill"); // it did come with the page

  const other = await browser.newContext();
  const stranger = uniqueParent();
  await registerThroughApi(other.request, stranger);
  for (const path of ["", "/categories/alphabet"]) {
    const response = await other.request.get(`/play/${child.id}${path}`);
    expect(await response.text(), `/play/:childId${path}`).not.toContain("Zebedeequill");
  }
  // Signed out altogether: sent to log in, with nothing of the child.
  const anonymous = await browser.newContext();
  const away = await anonymous.request.get(`${WEB_URL}/play/${child.id}`, { maxRedirects: 0 });
  expect(away.status()).toBeGreaterThanOrEqual(300);
  expect(await away.text()).not.toContain("Zebedeequill");

  await deleteAccount(other.request, stranger);
  await other.close();
  await anonymous.close();
});

import { createChild, expect, test } from "../fixtures";
import { createScanner } from "../fixtures/a11y";
import { activityOf, allLessons, gameReady, METHODS, playActivity } from "../fixtures/games";

/**
 * Automated accessibility scan of every route and the states a person can put it in (TKT-077).
 * It finds what rules can find (names, roles, contrast, landmarks, target size). It does not
 * replace a person with a keyboard or a screen reader: see docs/ACCESSIBILITY.md.
 */
test.describe("accessibility scan", () => {
  // Many pages, each waited for and scanned, in one test.
  test.describe.configure({ timeout: 240_000 });

  test.beforeEach(async ({ page }) => {
    // Movement off, so nothing is measured half faded in.
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  test("the scanner notices faults (so a clean result means something)", async ({ page }) => {
    const a11y = createScanner(page);
    await page.goto("/");
    await page.getByRole("main").evaluate((main) => {
      main.insertAdjacentHTML(
        "beforeend",
        '<p style="color:#bbb;background:#fff">Faint words</p><button type="button"></button>',
      );
    });
    await a11y.scan("a page with two planted faults");
    expect(a11y.findings.map((f) => f.rule)).toEqual(
      expect.arrayContaining(["color-contrast", "button-name"]),
    );
  });

  test("public pages and account forms", async ({ page }, testInfo) => {
    const a11y = createScanner(page);
    for (const path of [
      "/",
      "/privacy",
      "/terms",
      "/login",
      "/register",
      "/forgot-password",
      "/reset-password",
      "/reset-password#token=not-a-real-token-but-long-enough",
      "/goodbye",
      "/no-such-page",
    ]) {
      await page.goto(path);
      await a11y.scan(path);
    }

    await page.goto("/register");
    await page.getByRole("button", { name: "Create account" }).click();
    await a11y.scan("/register with errors");

    await page.goto("/login");
    await page.getByRole("button", { name: "Log in" }).click();
    await a11y.scan("/login with errors");
    await page.getByLabel("Email address").fill("nobody@littlesteps.local");
    await page.getByLabel("Password", { exact: false }).first().fill("not-the-right-password");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await a11y.scan("/login refused");

    await page.goto("/forgot-password");
    await page.getByLabel("Email address").fill("nobody@littlesteps.local");
    await page.getByRole("button").last().click();
    await page.waitForTimeout(500);
    await a11y.scan("/forgot-password sent");

    a11y.report(testInfo);
  });

  test("parent area and its dialogs", async ({ page, context, parent, isMobile }, testInfo) => {
    void parent;
    const a11y = createScanner(page);

    for (const path of ["/dashboard", "/children", "/play"]) {
      await page.goto(path);
      await a11y.scan(`${path} with no children`);
    }

    const child = await createChild(context.request, "Mia");
    await createChild(context.request, "Leo", "AGE_5");
    for (const path of [
      "/dashboard",
      "/children",
      "/settings",
      `/dashboard/${child.id}/report`,
      `/dashboard/${child.id}/history`,
      "/grown-ups",
      "/play",
    ]) {
      await page.goto(path);
      await a11y.scan(path.replace(child.id, ":childId"));
    }

    await page.goto("/children");
    await page.getByRole("button", { name: "Add a child" }).click();
    await a11y.scan("add child dialog");
    await page.getByRole("dialog").getByRole("button", { name: "Add child" }).click();
    await a11y.scan("add child dialog with errors");
    for (const name of ["Edit Mia", "Download data for Mia", "Delete Mia"]) {
      await page.goto("/children");
      await page.getByRole("button", { name }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await a11y.scan(name);
    }

    for (const name of [/^Download (my|your)/, /^Delete (my )?account/]) {
      await page.goto("/settings");
      const open = page.getByRole("button", { name }).first();
      await open.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await a11y.scan(`settings dialog ${name.source}`);
    }

    await page.goto("/dashboard");
    await page.getByRole("button", { name: /^Account/ }).click();
    await a11y.scan("account menu open");
    if (isMobile) {
      await page.goto("/dashboard");
      await page.getByRole("button", { name: "Menu" }).click();
      await a11y.scan("phone navigation open");
    }

    a11y.report(testInfo);
  });

  test("child area screens", async ({ page, child }, testInfo) => {
    const a11y = createScanner(page);
    for (const path of ["", "/rewards", "/categories/alphabet", "/categories/numbers"]) {
      await page.goto(`/play/${child.id}${path}`);
      await a11y.scan(`/play/:childId${path}`);
    }

    await page.route("**/api/v1/children/*/rewards", (route) => route.abort());
    await page.goto(`/play/${child.id}/rewards`);
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await a11y.scan("a child screen when the server cannot be reached");

    a11y.report(testInfo);
  });

  test("every game screen, the finish and the badge", async ({
    page,
    context,
    parent,
  }, testInfo) => {
    void parent;
    const a11y = createScanner(page);
    const child = await createChild(context.request, "Max", "AGE_5");
    const lessons = await allLessons(context.request, child.id);

    const wanted = new Set(Object.keys(METHODS));
    for (const lesson of lessons) {
      if (!lesson.activities.some((a) => wanted.has(a.type))) continue;
      await page.goto(`/play/${child.id}/lessons/${lesson.id}`);
      for (const summary of lesson.activities) {
        const activity = await activityOf(context.request, summary.id);
        await expect(page.getByText(activity.title, { exact: true }).first()).toBeVisible();
        if (wanted.delete(activity.type)) {
          await gameReady(page);
          await a11y.scan(`game ${activity.type}`);
        }
        await playActivity(page, activity, "tap");
      }
      await expect(page.getByRole("heading", { name: "Lesson complete!" })).toBeVisible();
      await expect(page.getByText("Saving your stars...")).toBeHidden();
      const badge = page.getByRole("dialog");
      if (await badge.isVisible()) {
        await a11y.scan(`badge reveal after ${lesson.title}`);
        for (let i = 0; i < 6 && (await badge.isVisible()); i += 1) {
          await badge.locator('[data-primary="true"]').click();
          await page.waitForTimeout(300);
        }
      }
      await a11y.scan(`lesson complete ${lesson.title}`);
      if (wanted.size === 0) break;
    }
    expect([...wanted], "every game type was scanned").toEqual([]);

    await page.goto(`/play/${child.id}/rewards`);
    await a11y.scan("badge shelf with badges");
    await page.goto(`/dashboard/${child.id}/report`);
    await a11y.scan("report with progress");
    await page.goto(`/dashboard/${child.id}/history`);
    await a11y.scan("history with progress");
    await page.goto("/dashboard");
    await a11y.scan("dashboard with progress");

    a11y.report(testInfo);
  });
});

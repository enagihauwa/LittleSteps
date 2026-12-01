import { createChild, expect, test } from "../fixtures";
import { activityOf, allLessons, gameReady, METHODS, playActivity } from "../fixtures/games";
import { createLayoutChecker } from "../fixtures/layout";

/**
 * Every screen at five sizes (TKT-078); the sizes are the `size-*` projects in
 * playwright.config.ts. Names are the longest the app accepts, with no space to break at, which
 * is what usually pushes a layout apart. See e2e/README.md for the checks by hand on real devices.
 */
const LONG_NICKNAME = "Wolfeschlegelsteinha"; // 20 characters, the limit

test.describe("layout", () => {
  test.describe.configure({ timeout: 240_000 });

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  test("the checks notice faults (so a pass means something)", async ({ page }, testInfo) => {
    const layout = createLayoutChecker(page, testInfo);
    await page.goto("/");
    await page.getByRole("main").evaluate((main) => {
      main.insertAdjacentHTML(
        "afterbegin",
        '<div style="position:relative;height:60px;width:2000px">' +
          '<button style="position:absolute;left:0;top:0;width:30px;height:30px">a</button>' +
          '<button style="position:absolute;left:10px;top:10px;width:60px;height:60px">b</button>' +
          '<button style="position:absolute;left:1900px;top:0;width:60px;height:60px">c</button>' +
          '<button style="position:absolute;left:100px;top:-900px;width:60px;height:60px">d</button>' +
          '<input name="e" style="width:50px"></div>',
      );
    });
    await layout.check("planted faults", { child: true });
    // The fault this ticket found: centred content taller than its box loses its top for good.
    await page.evaluate(() => {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<div role="dialog" style="position:fixed;inset:0;overflow-y:auto;display:flex;' +
          'flex-direction:column;justify-content:center;background:#fff">' +
          '<h2 style="flex-shrink:0">Lost title</h2><div style="height:2000px;flex-shrink:0"></div></div>',
      );
    });
    await layout.check("planted centring fault");
    expect(layout.problems.join(String.fromCharCode(10))).toContain(
      'planted centring fault: cut off at the top: h2 "Lost title"',
    );
    const all = layout.problems.join("\n");
    for (const kind of [
      "scrolls sideways",
      "off the screen",
      "overlap:",
      "small target 30x30",
      "cut off at the top",
      "narrow text box",
    ]) {
      expect(all).toContain(kind);
    }
  });

  test("public pages", async ({ page }, testInfo) => {
    const layout = createLayoutChecker(page, testInfo);
    for (const path of ["/", "/login", "/register", "/forgot-password", "/privacy", "/terms"]) {
      await page.goto(path);
      await layout.check(path === "/" ? "landing" : path);
    }
    await page.goto("/register");
    await page.getByRole("button", { name: "Create account" }).click();
    await layout.check("register with errors");
    layout.report();
  });

  test("parent area", async ({ page, context, parent }, testInfo) => {
    void parent;
    const layout = createLayoutChecker(page, testInfo);
    await context.request.patch("/api/v1/me", {
      headers: { "X-LS-Client": "web" },
      data: { displayName: "Bartholomew-Maximilian-Featherstonehaugh-Worthington-Smythe" },
    });
    await page.goto("/dashboard");
    await layout.check("dashboard empty");

    const child = await createChild(context.request, LONG_NICKNAME);
    for (const name of ["Leo", "Mia", "Ada", "Sam", "Zoe"]) {
      await createChild(context.request, name);
    }
    for (const [name, path] of [
      ["dashboard", "/dashboard"],
      ["children", "/children"],
      ["settings", "/settings"],
      ["report", `/dashboard/${child.id}/report`],
      ["history", `/dashboard/${child.id}/history`],
      ["grown-ups", "/grown-ups"],
      ["profile picker", "/play"],
    ] as const) {
      await page.goto(path);
      await layout.check(name);
    }

    await page.goto("/children");
    await page.getByRole("button", { name: `Edit ${LONG_NICKNAME}` }).click();
    await layout.check("edit child dialog");
    await page.goto("/children");
    await page.getByRole("button", { name: `Delete ${LONG_NICKNAME}` }).click();
    await layout.check("delete child dialog");
    layout.report();
  });

  test("child area and every game", async ({ page, context, parent }, testInfo) => {
    void parent;
    const layout = createLayoutChecker(page, testInfo);
    const child = await createChild(context.request, LONG_NICKNAME, "AGE_5");

    for (const [name, path] of [
      ["child home", ""],
      ["badges empty", "/rewards"],
      ["category", "/categories/alphabet"],
    ] as const) {
      await page.goto(`/play/${child.id}${path}`);
      await layout.check(name, { child: true });
    }

    const lessons = await allLessons(context.request, child.id);
    const wanted = new Set(Object.keys(METHODS));
    let badgeSeen = false;
    for (const lesson of lessons) {
      if (!lesson.activities.some((a) => wanted.has(a.type))) continue;
      await page.goto(`/play/${child.id}/lessons/${lesson.id}`);
      for (const summary of lesson.activities) {
        const activity = await activityOf(context.request, summary.id);
        await expect(page.getByText(activity.title, { exact: true }).first()).toBeVisible();
        if (wanted.delete(activity.type)) {
          await gameReady(page);
          await layout.check(`game ${activity.type}`, { child: true });
        }
        await playActivity(page, activity, "tap");
      }
      await expect(page.getByRole("heading", { name: "Lesson complete!" })).toBeVisible();
      await expect(page.getByText("Saving your stars...")).toBeHidden();
      const badge = page.getByRole("dialog");
      if (await badge.isVisible()) {
        await layout.check("badge reveal", { child: true, fits: true });
        badgeSeen = true;
        for (let i = 0; i < 6 && (await badge.isVisible()); i += 1) {
          await badge.locator('[data-primary="true"]').click();
          await page.waitForTimeout(300);
        }
      }
      await layout.check("lesson complete", { child: true });
      if (wanted.size === 0) break;
    }
    expect([...wanted], "every game type was checked").toEqual([]);

    expect(badgeSeen, "a badge celebration was checked").toBe(true);
    await page.goto(`/play/${child.id}/rewards`);
    await layout.check("badges earned", { child: true });
    layout.report();
  });

  test("the break reminder", async ({ page, context, child }) => {
    const layout = createLayoutChecker(page, test.info());
    await context.request.patch("/api/v1/me", {
      headers: { "X-LS-Client": "web" },
      data: { breakReminderMinutes: 5 },
    });
    // The reminder counts real time: let the page's clock run ahead, on request.
    await page.addInitScript(() => {
      const real = Date.now.bind(Date);
      let skew = 0;
      (window as unknown as { skewClock: (ms: number) => void }).skewClock = (ms) => {
        skew += ms;
      };
      Date.now = () => real() + skew;
    });
    await page.goto(`/play/${child.id}`);
    await expect(page.getByRole("link", { name: /^Alphabet/ })).toBeVisible();
    // Wait for the app to start (it marks the page then).
    await expect(page.locator("html[data-motion]")).toBeAttached();
    await page.evaluate(() =>
      (window as unknown as { skewClock: (ms: number) => void }).skewClock(6 * 60_000),
    );
    await page.getByRole("link", { name: /^Alphabet/ }).click();
    await expect(page.getByRole("heading", { name: "Time for a rest" })).toBeVisible();
    await layout.check("break reminder", { child: true, fits: true });
    await page.getByRole("button", { name: "I am a grown-up" }).click();
    await layout.check("break reminder grown-up question");
    layout.report();
  });
});

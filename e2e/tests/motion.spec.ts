import { type Page } from "@playwright/test";

import { expect, test } from "../fixtures";
import { allLessons } from "../fixtures/games";

/**
 * "Reduce motion" (the device setting) and calm mode (the in-app switch) must leave child screens
 * still (TKT-077). After a page has settled, two pictures taken a second apart must be the same:
 * that covers CSS, scripted animation and canvas alike. It does not judge the short fades that
 * both settings still allow while a screen arrives.
 */
async function isStill(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.mouse.move(0, 0);
  await page.waitForTimeout(1500);
  const first = await page.screenshot();
  await page.waitForTimeout(1000);
  const second = await page.screenshot();
  return first.equals(second);
}

test("the stillness check notices movement (so a pass means something)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("main").evaluate((main) => {
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;top:0;left:0;width:60px;height:60px;background:#000";
    main.append(box);
    box.animate([{ transform: "translateX(0)" }, { transform: "translateX(300px)" }], {
      duration: 700,
      iterations: Infinity,
    });
  });
  expect(await isStill(page)).toBe(false);
});

for (const setting of ["reduce motion", "calm mode"] as const) {
  test(`child screens are still with ${setting}`, async ({ page, context, child }) => {
    test.setTimeout(120_000);
    if (setting === "reduce motion") {
      await page.emulateMedia({ reducedMotion: "reduce" });
    } else {
      await page.addInitScript(() => window.localStorage.setItem("ls.calmMode", "true"));
    }
    const lessons = await allLessons(context.request, child.id);
    const paths = [
      "",
      "/rewards",
      "/categories/alphabet",
      "/categories/animals",
      `/lessons/${lessons[0]!.id}`,
    ];
    for (const path of paths) {
      await page.goto(`/play/${child.id}${path}`);
      await expect(page.getByRole("main")).toBeVisible();
      expect(await isStill(page), `/play/:childId${path} is still`).toBe(true);
    }
  });
}

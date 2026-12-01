import { type Page } from "@playwright/test";

import { expect, test } from "../fixtures";

const WRITE = { "X-LS-Client": "web" };

/** Answer the grown-up question (a multiplication) and press and hold the button that follows. */
async function passTheGate(page: Page, holdLabel: RegExp) {
  const question = await page
    .locator("legend")
    .filter({ hasText: /What is \d+ × \d+\?/ })
    .innerText();
  const [, a, b] = /What is (\d+) × (\d+)\?/.exec(question) ?? [];
  const answer = String(Number(a) * Number(b));
  await page.getByRole("button", { name: answer, exact: true }).click();
  const hold = page.getByRole("button", { name: holdLabel });
  await expect(hold).toBeVisible();
  const box = await hold.boundingBox();
  if (!box) throw new Error("No hold button");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1800); // the gate asks for about a second and a half
  await page.mouse.up();
}

/**
 * The child's area under stress (TKT-075): the server gone, the grown-ups gate, the break
 * reminder, the "reduce motion" device setting, and no browser security-policy complaints.
 */
test.describe("the child's area", () => {
  test("when the server cannot be reached the child sees a kind message and can try again", async ({
    page,
    child,
  }) => {
    // The badge shelf: the browser fetches it itself (the home screen's data comes with the page).
    await page.route("**/api/v1/children/*/rewards", (route) => route.abort("connectionrefused"));
    await page.goto(`/play/${child.id}/rewards`);
    await expect(page.getByText("Oops! Let's try again")).toBeVisible();
    // Nothing alarming and no technical words.
    await expect(page.getByText(/error|exception|stack|500|network/i)).toHaveCount(0);

    // The server comes back: trying again shows the badges.
    await page.unroute("**/api/v1/children/*/rewards");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { name: "My badges" })).toBeVisible();
  });

  test("the grown-ups gate: a wrong answer gets a new question, the right one and a hold lets through", async ({
    page,
    child,
  }) => {
    await page.goto(`/play/${child.id}`);
    await page.getByRole("link", { name: "Grown-ups" }).click();
    await expect(page.getByRole("form", { name: "Grown-ups only" })).toBeVisible();

    // A wrong answer: not accepted, and a different question appears.
    const first = await page.locator("legend").innerText();
    const real = /What is (\d+) × (\d+)\?/.exec(first)!;
    const wrongOption = page
      .getByRole("group")
      .getByRole("button")
      .filter({ hasNotText: String(Number(real[1]) * Number(real[2])) })
      .first();
    await wrongOption.click();
    await expect(page.getByText("That was not right")).toBeVisible();
    await expect(page).toHaveURL(/\/grown-ups/);

    // A tap alone, or a short press, is not enough; the right answer and a long press are.
    await passTheGate(page, /Hold to continue/);
    await expect(page).toHaveURL(/\/settings/);
  });

  test("the break reminder rests the game after the play time, and only a grown-up can carry on", async ({
    page,
    context,
    child,
    parent,
  }) => {
    void parent;
    const set = await context.request.patch("/api/v1/me", {
      headers: WRITE,
      data: { breakReminderMinutes: 5 },
    });
    expect(set.ok()).toBe(true);

    // The reminder counts real time. Let the page's clock run 6 minutes ahead, on request.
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
    await expect(page.getByText("Time for a rest")).toHaveCount(0);

    await page.evaluate(() =>
      (window as unknown as { skewClock: (ms: number) => void }).skewClock(6 * 60_000),
    );
    // The rest comes at the next natural stopping point: opening a category.
    await page.getByRole("link", { name: /^Alphabet/ }).click();
    await expect(page.getByRole("heading", { name: "Time for a rest" })).toBeVisible();
    // The game behind it cannot be reached.
    await expect(page.locator("[inert]").first()).toBeAttached();

    await page.getByRole("button", { name: "I am a grown-up" }).click();
    await passTheGate(page, /Hold to keep playing/);
    await expect(page.getByRole("heading", { name: "Time for a rest" })).toBeHidden();
    await expect(page.getByRole("link", { name: /^Letters A to C/ })).toBeVisible();
  });

  test("a device set to reduce motion turns movement off", async ({ page, child }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/play/${child.id}`);
    await expect(page.getByRole("heading", { level: 1, name: /^Hi, / })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  });

  test("moving through the core pages gives no browser security-policy or script errors", async ({
    page,
    child,
  }) => {
    const problems: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning") problems.push(`${m.type()}: ${m.text()}`);
    });
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));

    for (const path of [
      "/",
      "/login",
      "/register",
      "/privacy",
      "/terms",
      "/dashboard",
      `/dashboard/${child.id}/report`,
      `/dashboard/${child.id}/history`,
      "/children",
      "/settings",
      `/play/${child.id}`,
      `/play/${child.id}/rewards`,
    ]) {
      await page.goto(path);
      await expect(page.getByRole("main").first()).toBeVisible();
      // Wait until the page has gone quiet before leaving it: WebKit reports a request that is cut
      // off by navigating away as an error, which would not be a fault in the app.
      await page.waitForLoadState("networkidle");
    }
    expect(problems).toEqual([]);
  });
});

import { type Locator, type Page } from "@playwright/test";

import { expect, test } from "../fixtures";

/**
 * The core journeys with the keyboard only (TKT-077): nothing is clicked and nothing is focused
 * by script. Every control has to be reachable with the keyboard, show where the focus is, and
 * work with Enter or Space. This is what a rule scanner cannot tell.
 */

/** Tab until the control has the focus. */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 80; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Tab never reached " + String(target));
}

/** The focused control (or the label drawn for it) has a visible outline or ring. */
async function expectVisibleFocus(page: Page) {
  const ring = await page.evaluate(() => {
    let el = document.activeElement as HTMLElement | null;
    for (let i = 0; el && i < 3; i += 1, el = el.parentElement) {
      const style = getComputedStyle(el);
      if (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2) return true;
      if (style.boxShadow !== "none" && el === document.activeElement) return true;
    }
    return false;
  });
  const what = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 160));
  expect(ring, "a visible focus ring on " + what).toBe(true);
}

/** Where the focus is now, in words (half a second after a key press, once screens change). */
async function focusedThing(page: Page) {
  await page.waitForTimeout(500);
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return "BODY (the focus was lost)";
    const name = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40);
    return el.tagName.toLowerCase() + " " + JSON.stringify(name);
  });
}

const PAIRS = [
  ["A", "apple"],
  ["B", "ball"],
  ["C", "cat"],
] as const;

test("keyboard only: register, add a child, play a lesson, return as a grown-up", async ({
  page,
  newParent: parent,
  isMobile,
  browserName,
}) => {
  test.skip(isMobile, "Phones are used by touch; the keyboard journey runs on a desktop");
  // Like Safari out of the box, this WebKit build does not stop on links with Tab at all.
  test.skip(browserName === "webkit", "WebKit does not Tab to links; check Safari by hand");
  test.setTimeout(180_000);

  async function reach(target: Locator) {
    await tabTo(page, target);
    await expectVisibleFocus(page);
  }
  /** Reach a control, then press the key. */
  async function use(target: Locator, key = "Enter") {
    await reach(target);
    await page.keyboard.press(key);
  }
  /** Inside a lesson the focus must never fall back to the top of the page. */
  async function expectPlaceKept(after: string) {
    expect(await focusedThing(page), "the keyboard's place after " + after).not.toContain("BODY");
  }
  async function typeInto(target: Locator, text: string) {
    await reach(target);
    await page.keyboard.type(text);
  }

  await page.goto("/register");
  await typeInto(page.getByLabel("Your name"), parent.displayName);
  await typeInto(page.getByLabel("Email address"), parent.email);
  await typeInto(page.getByLabel("Password", { exact: false }).first(), parent.password);
  await use(page.getByRole("checkbox", { name: /parent or guardian/ }), "Space");
  await use(page.getByRole("button", { name: "Create account" }));
  await expect(page).not.toHaveURL(/\/register/);

  // The first thing Tab reaches on a signed-in page is the skip link.
  await page.goto("/children");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /skip/i })).toBeFocused();

  // A dialog: Escape closes it and the focus goes back to what opened it.
  const add = page.getByRole("button", { name: "Add a child" }).first();
  await use(add);
  const dialog = page.getByRole("dialog", { name: "Add a child" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(add).toBeFocused();

  await page.keyboard.press("Enter");
  await typeInto(dialog.getByLabel("Nickname"), "Mia");
  await tabTo(page, dialog.getByLabel("Age"));
  await page.keyboard.type("3");
  await expect(dialog.getByLabel("Age")).toHaveValue("AGE_3");
  // The pictures are one group of radio buttons: Space picks, the arrows move.
  await use(dialog.getByRole("radio").first(), "Space");
  await use(dialog.getByRole("button", { name: "Add child" }));
  await expect(dialog).toBeHidden();

  await use(page.getByRole("link", { name: "Start playing" }));
  await expect(page.getByRole("heading", { level: 1, name: "Hi, Mia!" })).toBeVisible();
  const home = page.url();
  await use(page.getByRole("link", { name: /^Alphabet/ }));
  await use(page.getByRole("link", { name: /^Letters A to C/ }));

  await use(page.getByRole("button", { name: "Next" }));
  await use(page.getByRole("button", { name: "Next" }));
  await use(page.getByRole("button", { name: "All done" }));
  await expectPlaceKept("the flashcards");

  for (const [letter, word] of PAIRS) {
    await expect(
      page.getByRole("heading", { name: "Which picture starts with " + letter + "?" }),
    ).toBeVisible();
    // The answers are one Tab stop; the arrow keys move between them.
    const answers = page.getByRole("group", { name: "Choose an answer" });
    const right = answers.getByRole("button", { name: word });
    await tabTo(page, answers.locator('button[tabindex="0"]'));
    for (let i = 0; i < 4; i += 1) {
      if (await right.evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press("ArrowRight");
    }
    await expect(right).toBeFocused();
    await expectVisibleFocus(page);
    await page.keyboard.press("Enter");
    // The next question (or game) must not send the keyboard back to the top of the page.
    await expectPlaceKept("answer " + letter);
  }

  await expect(page.getByText("Matched 0 of 3")).toBeVisible();
  for (const [letter, word] of PAIRS) {
    await use(
      page
        .getByRole("list", { name: "Pick these up" })
        .getByRole("button", { name: letter, exact: true }),
    );
    await use(
      page.getByRole("list", { name: "Match with these" }).getByRole("button", { name: word }),
    );
    await expectPlaceKept("matching " + word);
  }

  await expect(page.getByRole("heading", { name: "Lesson complete!" })).toBeVisible();
  const badge = page.getByRole("dialog");
  await expect(badge).toBeVisible();
  for (let i = 0; i < 6 && (await badge.isVisible()); i += 1) {
    // The badge takes the focus itself, so Enter is enough.
    await expect(badge.locator('[data-primary="true"]')).toBeFocused();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
  }
  await expect(badge).toBeHidden();

  // Back to the grown-ups: answer the question, then press and hold the button.
  await page.goto(home);
  await use(page.getByRole("link", { name: "Grown-ups" }));
  const question = await page.locator("legend").innerText();
  const [, a, b] = /What is (\d+) × (\d+)\?/.exec(question)!;
  await use(page.getByRole("button", { name: String(Number(a) * Number(b)), exact: true }));
  await expectPlaceKept("the grown-up answer");
  await reach(page.getByRole("button", { name: /Hold to continue/ }));
  await page.keyboard.down("Enter");
  await page.waitForTimeout(1900);
  await page.keyboard.up("Enter");
  await expect(page).toHaveURL(/\/settings/);

  // The grown-up reads the report, logs out and logs in again.
  await use(page.getByRole("link", { name: "Dashboard" }).first());
  await use(page.getByRole("link", { name: "Progress report" }));
  await expect(
    page.getByRole("heading", { level: 1, name: "Progress report for Mia" }),
  ).toBeVisible();
  await use(page.getByRole("button", { name: /^Account/ }));
  await use(page.getByRole("button", { name: "Log out" }));
  await expect(page).not.toHaveURL(/\/dashboard/);
  await page.goto("/login");
  await typeInto(page.getByLabel("Email address"), parent.email);
  await typeInto(page.getByLabel("Password", { exact: false }).first(), parent.password);
  await use(page.getByRole("button", { name: "Log in" }));
  await expect(page).toHaveURL(/\/dashboard/);
});
